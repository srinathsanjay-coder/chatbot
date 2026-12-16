import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";

interface NativeGoogleAuthPluginInterface {
  signIn(): Promise<{ idToken: string; email?: string; displayName?: string }>;
  signOut(): Promise<void>;
}

const NativeGoogleAuth = registerPlugin<NativeGoogleAuthPluginInterface>("NativeGoogleAuth");
import {
  Auth,
  GoogleAuthProvider,
  User as FirebaseUser,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId);
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (typeof window === "undefined") {
    throw new Error("Firebase Auth can only be initialized in the browser.");
  }
  if (!isFirebaseConfigured()) {
    throw new Error(
      "Firebase environment variables are not configured. Set NEXT_PUBLIC_FIREBASE_* in frontend/.env.local."
    );
  }
  if (!cachedApp) {
    cachedApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  return cachedAuth;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export async function signInWithGoogle(): Promise<FirebaseUser | null> {
  const auth = getFirebaseAuth();

  if (Capacitor.isNativePlatform()) {
    let idToken: string | undefined;
    try {
      const res = await NativeGoogleAuth.signIn();
      idToken = res?.idToken;
    } catch (nativeErr: unknown) {
      const msg = nativeErr instanceof Error ? nativeErr.message : String(nativeErr);
      if (msg.includes("not implemented")) {
        const fbRes = await FirebaseAuthentication.signInWithGoogle();
        idToken = fbRes.credential?.idToken;
      } else {
        throw nativeErr;
      }
    }
    if (!idToken) {
      throw new Error(
        "Native Google Sign-In did not return an ID token. Ensure Android app ai.aetherbot.saas + SHA-1 is registered and google-services.json is included in the APK build."
      );
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const userCred = await signInWithCredential(auth, credential);
    return userCred.user;
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || "";
    if (code === "auth/unauthorized-domain") {
      throw new Error(
        `Domain "${window.location.hostname}" is not in Firebase Authorized Domains. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.`
      );
    }
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment" ||
      code === "auth/cancelled-popup-request"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function completeGoogleRedirect(): Promise<FirebaseUser | null> {
  const auth = getFirebaseAuth();
  const res = await getRedirectResult(auth);
  return res ? res.user : null;
}

export async function signInWithEmail(email: string, password: string, rememberMe: boolean): Promise<FirebaseUser> {
  const auth = getFirebaseAuth();
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function registerWithEmail(fullName: string, email: string, password: string): Promise<FirebaseUser> {
  const auth = getFirebaseAuth();
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (fullName.trim()) {
    await updateProfile(cred.user, { displayName: fullName.trim() });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function resendVerificationEmail(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth.currentUser) {
    throw new Error("No authenticated user found.");
  }
  await sendEmailVerification(auth.currentUser);
}

export async function resetPassword(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  await sendPasswordResetEmail(auth, email);
}

export async function logoutFirebase(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  if (Capacitor.isNativePlatform()) {
    await NativeGoogleAuth.signOut().catch(() => null);
    await FirebaseAuthentication.signOut().catch(() => null);
  }
  const auth = getFirebaseAuth();
  await signOut(auth);
}
