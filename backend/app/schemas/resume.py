from typing import Optional
from pydantic import BaseModel


class ResumeResponse(BaseModel):
    id: str
    candidate_id: str
    recruiter_id: str
    file_name: str
    file_path: str
    file_type: str
    file_size_bytes: int
    raw_text: str
    parse_status: str
    parse_error: str
    parsed_at: Optional[str] = None
    created_at: str
