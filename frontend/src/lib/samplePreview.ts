import { Candidate, Job } from "@/types";

/**
 * Clearly identified sample data used ONLY for initial UI previews
 * when the FastAPI backend / Supabase is not yet connected.
 * Never includes hardcoded AI screening scores or results.
 */
export const SAMPLE_PREVIEW_JOBS: Job[] = [
  {
    id: "sample-job-1",
    recruiter_id: "preview",
    title: "Senior Full-Stack Engineer",
    department: "Engineering",
    location: "Remote",
    employment_type: "Full-time",
    description: "Build scalable AI-powered web applications using React, TypeScript, and Python FastAPI.",
    required_skills: ["React", "TypeScript", "Python", "FastAPI", "PostgreSQL"],
    preferred_skills: ["LangChain", "Tailwind CSS", "Docker"],
    min_experience_years: 4,
    education_level: "Bachelor's Degree",
    status: "open",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "sample-job-2",
    recruiter_id: "preview",
    title: "AI / ML Engineer",
    department: "AI Platform",
    location: "Hybrid",
    employment_type: "Full-time",
    description: "Design and deploy LLM evaluation pipelines with LangGraph and Google Gemini.",
    required_skills: ["Python", "LangGraph", "LangChain", "LLMs"],
    preferred_skills: ["FastAPI", "PyMuPDF", "Vector DBs"],
    min_experience_years: 3,
    education_level: "Bachelor's or Master's",
    status: "open",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const SAMPLE_PREVIEW_CANDIDATES: Candidate[] = [
  {
    id: "sample-cand-1",
    recruiter_id: "preview",
    full_name: "Sample Candidate A",
    email: "candidate.a@example.com",
    phone: "",
    location: "San Francisco, CA",
    linkedin_url: "",
    current_title: "Full-Stack Developer",
    total_experience_years: 5,
    education_summary: "B.S. Computer Science",
    parsed_data: {
      skills: ["React", "TypeScript", "Python", "PostgreSQL", "Tailwind CSS"],
    },
    resumes: [
      {
        id: "sample-res-1",
        candidate_id: "sample-cand-1",
        file_name: "sample_candidate_a_resume.pdf",
        file_path: "",
        file_type: "pdf",
        file_size_bytes: 142000,
        raw_text: "Sample preview resume text. Connect FastAPI + Supabase to parse real PDF/DOCX files.",
        parse_status: "completed",
        parse_error: "",
        created_at: new Date().toISOString(),
      },
    ],
    screenings: [],
    created_at: new Date().toISOString(),
  },
  {
    id: "sample-cand-2",
    recruiter_id: "preview",
    full_name: "Sample Candidate B",
    email: "candidate.b@example.com",
    phone: "",
    location: "New York, NY",
    linkedin_url: "",
    current_title: "Backend Python Engineer",
    total_experience_years: 3.5,
    education_summary: "M.S. Data Science",
    parsed_data: {
      skills: ["Python", "FastAPI", "Docker", "SQL"],
    },
    resumes: [],
    screenings: [],
    created_at: new Date().toISOString(),
  },
];
