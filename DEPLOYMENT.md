# Deployment Guide — Option 3 (Vercel/Netlify + Railway/Render + PostgreSQL)

This guide walks you through deploying the **Frontend** to Vercel/Netlify, the **Backend** to Railway or Render, and setting up a managed **PostgreSQL Database** for persistent prompt history.

---

## Architecture Overview

```mermaid
graph LR
    User[Web Browser] --> |Interacts with| FE[Vercel Frontend]
    FE --> |API Requests| BE[Railway Backend]
    BE --> |Calls| Groq[Groq API]
    BE --> |Saves History| Postgres[(Managed PostgreSQL)]
```

---

## Step 1: Deploy the PostgreSQL Database

### Option A: Railway (Highly Recommended)
1. Log in to [Railway.app](https://railway.app/).
2. Click **New Project** -> **Provision PostgreSQL**.
3. Railway will spin up a database and automatically create a `DATABASE_URL` connection string.

### Option B: Render
1. Log in to [Render.com](https://render.com/).
2. Click **New** -> **PostgreSQL**.
3. Give it a name, select a region, and choose the **Free** tier.
4. Once created, copy the **Internal Database URL** (if deploying backend to Render) or **External Database URL** (for outside access).

---

## Step 2: Deploy the Backend (FastAPI)

### Option A: Railway
1. Click **New** in your project dashboard -> **Github Repo**.
2. Select your repository.
3. Railway will auto-detect the root workspace. Since the backend is in `/backend`, configure the **Root Directory** settings to `/backend` in the service settings, or let Railway run the start command from root:
   * **Start Command**: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
4. Under the **Variables** tab, add the following environment variables:
   * `GROQ_API_KEY` = `your_actual_groq_api_key`
   * `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (Railway automatically references the database connection URL if you spin it up in the same project).
5. Expose the service to the internet under settings -> **Generate Domain**. Copy this domain (e.g., `https://backend-production.up.railway.app`).

### Option B: Render
1. Click **New** -> **Web Service**.
2. Connect your GitHub repository.
3. Configure the following settings:
   * **Root Directory**: `backend`
   * **Build Command**: `pip install -r requirements.txt`
   * **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Under **Environment Variables**, click **Add Environment Variable**:
   * `GROQ_API_KEY` = `your_actual_groq_api_key`
   * `DATABASE_URL` = `your_postgres_database_url_from_step_1`
5. Click **Deploy**. Copy the service URL (e.g., `https://loop-prompt-backend.onrender.com`).

---

## Step 3: Deploy the Frontend (Vite / React)

### Option A: Vercel (Recommended)
1. Log in to [Vercel.com](https://vercel.com/).
2. Click **Add New** -> **Project** and import your GitHub repository.
3. Configure the project settings:
   * **Framework Preset**: `Vite`
   * **Root Directory**: `frontend`
4. Under **Environment Variables**, add:
   * `VITE_API_URL` = `https://your-backend-domain.com` (use the backend URL copied from Step 2, without a trailing slash).
5. Click **Deploy**. Vercel will build and launch your frontend site!

### Option B: Netlify
1. Log in to [Netlify.com](https://netlify.com/).
2. Click **Add new site** -> **Import an existing project**.
3. Select your GitHub repository.
4. Configure build settings:
   * **Base Directory**: `frontend`
   * **Build Command**: `npm run build`
   * **Publish Directory**: `dist`
5. Click **Show advanced** -> **New Variable**:
   * `VITE_API_URL` = `https://your-backend-domain.com` (from Step 2).
6. Click **Deploy Site**.

---

## Troubleshooting & Verification

1. **Verify Database connection**: Visit your backend's `/health` endpoint (e.g., `https://your-backend.com/health`). It should respond with:
   ```json
   {
     "status": "ok",
     "groq_configured": true,
     "message": "Groq API is configured."
   }
   ```
   If it fails to connect to PostgreSQL, make sure the `DATABASE_URL` is set correctly and the schema is automatically initialized.
2. **CORS Errors**: The FastAPI backend includes `allow_origins=["*"]`, which permits your Vercel frontend domain to query the backend from any origin. If you want to lock it down, replace `allow_origins=["*"]` in `backend/main.py` with your specific frontend domain.
