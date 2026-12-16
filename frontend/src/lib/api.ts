import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

function resolveApiBaseUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (
      configured.includes("localhost") &&
      host &&
      host !== "localhost" &&
      host !== "127.0.0.1"
    ) {
      return `${window.location.protocol}//${host}:8000`;
    }
  }
  return configured;
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getStoredTenantId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("aetherbot_tenant_id");
}

export async function getAuthToken(): Promise<string | null> {
  if (typeof window === "undefined" || !isFirebaseConfigured()) return null;
  try {
    const auth = getFirebaseAuth();
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { tenantId?: string | null; skipAuth?: boolean } = {}
): Promise<T> {
  const { tenantId, skipAuth, headers: customHeaders, body, ...rest } = options;
  const headers = new Headers(customHeaders || {});

  if (!skipAuth) {
    const token = await getAuthToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const effectiveTenant = tenantId !== undefined ? tenantId : getStoredTenantId();
  if (effectiveTenant) {
    headers.set("X-Tenant-ID", effectiveTenant);
  }

  if (body && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    ...rest,
    headers,
    body,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    if (data && typeof data === "object" && "detail" in data) {
      const raw = (data as { detail: unknown }).detail;
      if (raw) detail = String(raw);
    }
    throw new ApiError(res.status, detail);
  }

  return data as T;
}
