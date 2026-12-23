export interface Job {
  id: string;
  recruiter_id: string;
  title: string;
  department: string;
  location: string;
  employment_type: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
  education_level: string;
  status: "open" | "paused" | "closed";
  created_at: string;
  updated_at: string;
}

export interface Resume {
  id: string;
  candidate_id: string;
  file_name: string;
  file_path: string;
  file_type: "pdf" | "docx";
  file_size_bytes: number;
  raw_text: string;
  parse_status: "pending" | "completed" | "failed";
  parse_error: string;
  parsed_at?: string;
  created_at: string;
}

export interface Candidate {
  id: string;
  recruiter_id: string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  linkedin_url: string;
  current_title: string;
  total_experience_years: number;
  education_summary: string;
  parsed_data: {
    skills?: string[];
    work_experience?: Array<{
      role: string;
      company: string;
      duration: string;
      highlights: string[];
    }>;
    projects?: Array<{
      name: string;
      description?: string;
      technologies?: string[];
      highlights?: string[];
    }>;
    education?: Array<{
      degree: string;
      field: string;
      institution: string;
      year: string;
    }>;
    certifications?: string[];
    summary?: string;
  };
  resumes?: Resume[];
  screenings?: Screening[];
  created_at: string;
}

export interface Screening {
  id: string;
  job_id: string;
  candidate_id: string;
  resume_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  error_message?: string;
  overall_score: number;
  skills_score: number;
  experience_score: number;
  education_score: number;
  skills_analysis: {
    matched_required_skills?: string[];
    missing_required_skills?: string[];
    matched_preferred_skills?: string[];
    transferable_skills?: string[];
    evidence?: string[];
    rationale?: string;
  };
  experience_analysis: {
    estimated_relevant_years?: number;
    seniority_alignment?: string;
    relevant_roles?: string[];
    projects_and_achievements?: string[];
    selection_reasons?: string[];
    rejection_reasons?: string[];
    evidence?: string[];
    rationale?: string;
  };
  education_analysis: {
    meets_requirement?: boolean;
    highest_degree?: string;
    relevant_certifications?: string[];
    evidence?: string[];
    rationale?: string;
  };
  strengths: string[];
  gaps: string[];
  selection_reasons?: string[];
  rejection_reasons?: string[];
  projects_and_achievements?: string[];
  interview_questions: string[];
  ai_recommendation: "strong_match" | "potential_match" | "needs_review" | "low_match";
  ai_summary: string;
  human_decision: "pending_review" | "shortlisted" | "interview" | "hold" | "rejected";
  human_notes: string;
  reviewed_at?: string;
  model_used: string;
  processing_time_ms: number;
  created_at: string;
  jobs?: Partial<Job>;
  candidates?: Partial<Candidate>;
  resumes?: Partial<Resume>;
}

export interface RecruiterSettings {
  recruiter_id: string;
  weight_skills: number;
  weight_experience: number;
  weight_education: number;
  default_model: string;
  auto_parse_on_upload: boolean;
}

export interface RecruiterProfile {
  id: string;
  full_name: string;
  company: string;
  role: string;
}
