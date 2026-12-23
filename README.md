# HireWise AI – Intelligent Candidate Screening and Recruitment Automation System

HireWise AI is a full-stack, AI-powered recruitment management system that extracts structured candidate data from PDF and DOCX resumes, evaluates candidate fit against job descriptions using **Google Gemini**, **LangChain**, and **LangGraph**, and generates explainable screening insights with **human-in-the-loop** recruiter decision controls.

## Tech Stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts, TanStack Query
- **Backend:** Python, FastAPI, PyMuPDF, python-docx
- **AI:** Google Gemini API, LangChain, LangGraph
- **Database, Auth & Storage:** Supabase (PostgreSQL + RLS, Auth, Storage)

## Setup Instructions

### 1. Supabase Setup
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_storage.sql`
3. Copy your Project URL, Anon Key, and Service Role Key.

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
# Fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_BASE_URL
npm run dev
```
