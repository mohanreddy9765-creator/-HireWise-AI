from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ParsedWorkExperience(BaseModel):
    role: str = ""
    company: str = ""
    duration: str = ""
    highlights: List[str] = Field(default_factory=list)


class ParsedEducation(BaseModel):
    degree: str = ""
    field: str = ""
    institution: str = ""
    year: str = ""


class ParsedProject(BaseModel):
    name: str = ""
    description: str = ""
    technologies: List[str] = Field(default_factory=list)
    highlights: List[str] = Field(default_factory=list)


class ParsedResumeProfile(BaseModel):
    full_name: str = Field(default="Unknown Candidate")
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin_url: str = ""
    current_title: str = ""
    total_experience_years: float = 0.0
    skills: List[str] = Field(default_factory=list)
    work_experience: List[ParsedWorkExperience] = Field(default_factory=list)
    projects: List[ParsedProject] = Field(default_factory=list)
    education: List[ParsedEducation] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    education_summary: str = ""
    summary: str = ""


class CandidateCreate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=200)
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin_url: str = ""
    current_title: str = ""
    total_experience_years: float = Field(default=0, ge=0, le=60)
    education_summary: str = ""
    parsed_data: Dict[str, Any] = Field(default_factory=dict)


class CandidateUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    current_title: Optional[str] = None
    total_experience_years: Optional[float] = Field(default=None, ge=0, le=60)
    education_summary: Optional[str] = None
    parsed_data: Optional[Dict[str, Any]] = None
