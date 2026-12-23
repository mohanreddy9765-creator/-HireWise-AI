-- HireWise AI: Initial PostgreSQL Schema
-- Run in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Recruiter Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT '',
    company TEXT DEFAULT '',
    role TEXT DEFAULT 'Recruiter',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Recruiter Settings
CREATE TABLE IF NOT EXISTS public.recruiter_settings (
    recruiter_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    weight_skills INTEGER NOT NULL DEFAULT 50 CHECK (weight_skills >= 0 AND weight_skills <= 100),
    weight_experience INTEGER NOT NULL DEFAULT 35 CHECK (weight_experience >= 0 AND weight_experience <= 100),
    weight_education INTEGER NOT NULL DEFAULT 15 CHECK (weight_education >= 0 AND weight_education <= 100),
    default_model TEXT NOT NULL DEFAULT 'gemini-3.5-flash-lite',
    auto_parse_on_upload BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT weights_sum_100 CHECK (weight_skills + weight_experience + weight_education = 100)
);

-- 3. Jobs
CREATE TABLE IF NOT EXISTS public.jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    department TEXT DEFAULT '',
    location TEXT DEFAULT 'Remote',
    employment_type TEXT NOT NULL DEFAULT 'Full-time',
    description TEXT NOT NULL,
    required_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    preferred_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    min_experience_years NUMERIC(4,1) NOT NULL DEFAULT 0,
    education_level TEXT DEFAULT 'Any',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paused', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Candidates
CREATE TABLE IF NOT EXISTS public.candidates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT 'Unknown Candidate',
    email TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    location TEXT DEFAULT '',
    linkedin_url TEXT DEFAULT '',
    current_title TEXT DEFAULT '',
    total_experience_years NUMERIC(4,1) DEFAULT 0,
    education_summary TEXT DEFAULT '',
    parsed_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Resumes
CREATE TABLE IF NOT EXISTS public.resumes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
    recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx')),
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    raw_text TEXT DEFAULT '',
    parse_status TEXT NOT NULL DEFAULT 'pending' CHECK (parse_status IN ('pending', 'completed', 'failed')),
    parse_error TEXT DEFAULT '',
    parsed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. AI Screenings (Human-in-the-Loop)
CREATE TABLE IF NOT EXISTS public.screenings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
    resume_id UUID NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,
    recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    error_message TEXT DEFAULT '',
    overall_score NUMERIC(5,2) DEFAULT 0,
    skills_score NUMERIC(5,2) DEFAULT 0,
    experience_score NUMERIC(5,2) DEFAULT 0,
    education_score NUMERIC(5,2) DEFAULT 0,
    skills_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
    experience_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
    education_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
    strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
    gaps JSONB NOT NULL DEFAULT '[]'::jsonb,
    interview_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    ai_recommendation TEXT DEFAULT 'needs_review' CHECK (ai_recommendation IN ('strong_match', 'potential_match', 'needs_review', 'low_match')),
    ai_summary TEXT DEFAULT '',
    human_decision TEXT NOT NULL DEFAULT 'pending_review' CHECK (human_decision IN ('pending_review', 'shortlisted', 'interview', 'hold', 'rejected')),
    human_notes TEXT DEFAULT '',
    reviewed_at TIMESTAMPTZ,
    model_used TEXT DEFAULT '',
    processing_time_ms INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Screening History & Audit Log
CREATE TABLE IF NOT EXISTS public.screening_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    screening_id UUID NOT NULL REFERENCES public.screenings(id) ON DELETE CASCADE,
    recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL CHECK (action_type IN ('ai_screened', 'decision_updated')),
    previous_decision TEXT DEFAULT '',
    new_decision TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_jobs_recruiter ON public.jobs(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_candidates_recruiter ON public.candidates(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_resumes_candidate ON public.resumes(candidate_id);
CREATE INDEX IF NOT EXISTS idx_screenings_job ON public.screenings(job_id);
CREATE INDEX IF NOT EXISTS idx_screenings_candidate ON public.screenings(candidate_id);
CREATE INDEX IF NOT EXISTS idx_screenings_recruiter ON public.screenings(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_history_screening ON public.screening_history(screening_id);

-- Trigger: auto-create profile & default settings on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', 'Recruiter'))
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.recruiter_settings (recruiter_id)
    VALUES (NEW.id)
    ON CONFLICT (recruiter_id) DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
