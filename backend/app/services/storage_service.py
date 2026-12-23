import re
import uuid
from app.core.config import get_settings
from app.db.supabase import get_supabase_admin


def upload_resume_file(
    recruiter_id: str,
    candidate_id: str,
    file_name: str,
    file_bytes: bytes,
    content_type: str,
) -> str:
    """Upload a resume file to the private Supabase Storage bucket and return its path."""
    settings = get_settings()
    supabase = get_supabase_admin()
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", file_name)
    storage_path = f"{recruiter_id}/{candidate_id}/{uuid.uuid4().hex}_{safe_name}"

    supabase.storage.from_(settings.SUPABASE_STORAGE_BUCKET).upload(
        path=storage_path,
        file=file_bytes,
        file_options={"content-type": content_type},
    )
    return storage_path


def get_resume_signed_url(file_path: str, expires_in: int = 3600) -> str:
    """Generate a temporary signed URL for downloading a resume."""
    settings = get_settings()
    supabase = get_supabase_admin()
    result = supabase.storage.from_(settings.SUPABASE_STORAGE_BUCKET).create_signed_url(
        file_path, expires_in
    )
    if isinstance(result, dict):
        return result.get("signedURL") or result.get("signedUrl") or ""
    return getattr(result, "signed_url", "") or ""


def delete_resume_file(file_path: str) -> None:
    """Remove a resume file from Supabase Storage."""
    settings = get_settings()
    supabase = get_supabase_admin()
    supabase.storage.from_(settings.SUPABASE_STORAGE_BUCKET).remove([file_path])
