# AetherBot — Multi-Tenant AI Chatbot Builder SaaS Platform

A complete, production-ready multi-tenant AI Chatbot Builder SaaS platform built with **Next.js (TypeScript + Tailwind CSS + Shadcn/UI + Recharts)**, **FastAPI (Pydantic + SQLAlchemy + pgvector)**, **PostgreSQL + pgvector**, **Redis**, **Firebase Authentication**, and an **Android APK** wrapper via Capacitor.

---

## Architecture Overview

- **Frontend (`frontend/`)**: Next.js App Router, React, TypeScript, Tailwind CSS, Shadcn/UI primitives, Recharts analytics, Firebase Web SDK, PWA manifest, and Capacitor Android (`frontend/android/`).
- **Backend (`backend/`)**: Python FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic migrations, Firebase Admin SDK ID token verification, RAG AI Engine (`pgvector` cosine similarity + OpenAI / Gemini / OpenAI-compatible LLM & Embeddings), Document Processor (PDF, DOCX, CSV, TXT), SSRF-hardened Website Crawler, Redis rate limiting, and PostgreSQL Row-Level Security (RLS).
- **Database (`PostgreSQL + pgvector`)**: 17 normalized SaaS tables (`users`, `tenants`, `tenant_members`, `chatbots`, `chatbot_settings`, `faqs`, `knowledge_sources`, `knowledge_chunks`, `conversations`, `messages`, `feedback`, `subscriptions`, `plans`, `payments`, `usage_records`, `integrations`, `audit_logs`).

---

## 1. Cloud Hosting Options

### Option A: One-Click Render Blueprint (`render.yaml`)
1. Push this repository to GitHub (never commit `.env`, `.env.local`, or `service-account.json`).
2. In [Render Dashboard](https://dashboard.render.com/), choose **New → Blueprint** and select your repo (`render.yaml` provisions PostgreSQL 16, Redis, `aetherbot-backend`, and `aetherbot-frontend`).
3. Fill in the prompted environment variables (`FIREBASE_*`, `LLM_API_KEY`, `CORS_ORIGINS`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_FIREBASE_*`).
4. Add your deployed frontend domain (e.g., `your-app.onrender.com`) to **Firebase Console → Authentication → Settings → Authorized domains**.

### Option B: Vercel (Frontend) + Render/Railway (Backend)
1. Deploy `frontend/` on **Vercel** (`Root Directory: frontend`) with `NEXT_PUBLIC_API_URL=https://your-backend-domain.com` and `NEXT_PUBLIC_FIREBASE_*`.
2. Deploy `backend/` on **Render / Railway / Fly.io** using `backend/Dockerfile` with PostgreSQL + pgvector and Redis.
3. Add your Vercel domain to `CORS_ORIGINS` in backend env AND to Firebase **Authorized domains**.

### Option C: Self-Hosted VPS with Automatic HTTPS (`docker-compose.prod.yml`)
```bash
APP_DOMAIN=app.yourdomain.com API_DOMAIN=api.yourdomain.com POSTGRES_PASSWORD=strongpassword \
  docker compose -f docker-compose.prod.yml up -d --build
```
Apply PostgreSQL Row-Level Security policies after initial database startup:
```bash
psql "$DATABASE_URL" -f backend/app/db/rls_policies.sql
```

---

## 2. Mobile & Android APK

- **Any Phone (iOS & Android Web/PWA)**: Open your hosted URL (or `http://<your-pc-ip>:3000` on the same Wi-Fi) in Chrome or Safari and tap **Add to Home Screen**.
- **Android APK (`frontend/android`)**:
  - Built with Capacitor (`ai.aetherbot.saas`) using `frontend/capacitor.config.ts`.
  - Universal APK prompts for your hosted HTTPS URL (or local Wi-Fi URL `http://<PC-IP>:3000`) on first launch and remembers it.
  - To bake a specific hosted URL directly into the APK:
    ```powershell
    cd frontend
    $env:CAPACITOR_SERVER_URL="https://your-hosted-frontend.com"
    npx cap sync android
    cd android
    .\gradlew.bat assembleDebug
    ```
  - Or run the GitHub Actions workflow `.github/workflows/android-apk.yml` and download the generated APK artifact.

---

## 3. Running Locally (Development)

### Backend
```bash
cd backend
.\.venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Frontend
```bash
cd frontend
npm run dev
```

---

## 4. Granting Super Admin Access (Server-Controlled Only)

1. Set `SUPER_ADMIN_EMAILS=owner@yourcompany.com` in `backend/.env`, **or**
2. Run:
   ```bash
   python backend/scripts/grant_super_admin.py --email owner@yourcompany.com
   ```

---

## 5. Tests & Type Checks

```bash
cd backend && .\.venv\Scripts\python.exe -m pytest -v
cd frontend && npm run typecheck && npm run build
```
