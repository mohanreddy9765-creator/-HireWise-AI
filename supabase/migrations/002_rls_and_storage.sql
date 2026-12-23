-- HireWise AI: Row Level Security (RLS) & Storage Bucket Setup

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruiter_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.screenings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.screening_history ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

-- Recruiter Settings policies
CREATE POLICY "Users can manage own settings" ON public.recruiter_settings
    FOR ALL USING (auth.uid() = recruiter_id) WITH CHECK (auth.uid() = recruiter_id);

-- Jobs policies
CREATE POLICY "Recruiters manage own jobs" ON public.jobs
    FOR ALL USING (auth.uid() = recruiter_id) WITH CHECK (auth.uid() = recruiter_id);

-- Candidates policies
CREATE POLICY "Recruiters manage own candidates" ON public.candidates
    FOR ALL USING (auth.uid() = recruiter_id) WITH CHECK (auth.uid() = recruiter_id);

-- Resumes policies
CREATE POLICY "Recruiters manage own resumes" ON public.resumes
    FOR ALL USING (auth.uid() = recruiter_id) WITH CHECK (auth.uid() = recruiter_id);

-- Screenings policies
CREATE POLICY "Recruiters manage own screenings" ON public.screenings
    FOR ALL USING (auth.uid() = recruiter_id) WITH CHECK (auth.uid() = recruiter_id);

-- Screening History policies
CREATE POLICY "Recruiters view own screening history" ON public.screening_history
    FOR ALL USING (auth.uid() = recruiter_id) WITH CHECK (auth.uid() = recruiter_id);

-- Create private Storage bucket for resumes
INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies
CREATE POLICY "Recruiters can upload own resumes" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Recruiters can read own resumes" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Recruiters can delete own resumes" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
