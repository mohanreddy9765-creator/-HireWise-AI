from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin
from app.schemas.candidate import CandidateCreate, CandidateUpdate

router = APIRouter(prefix="/candidates", tags=["Candidates"])


@router.get("")
async def list_candidates(
    search: str | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("candidates")
        .select("*, resumes(id, file_name, file_type, parse_status, created_at)")
        .eq("recruiter_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )
    rows = resp.data
    if search:
        q = search.lower()
        rows = [
            c
            for c in rows
            if q in (c.get("full_name") or "").lower()
            or q in (c.get("email") or "").lower()
            or q in (c.get("current_title") or "").lower()
        ]
    return rows


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_candidate(
    payload: CandidateCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    data = payload.model_dump()
    data["recruiter_id"] = user.id
    return supabase.table("candidates").insert(data).execute().data[0]


@router.get("/{candidate_id}")
async def get_candidate(
    candidate_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("candidates")
        .select("*, resumes(*), screenings(*, jobs(id, title, department))")
        .eq("id", candidate_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return resp.data[0]


@router.patch("/{candidate_id}")
async def update_candidate(
    candidate_id: str,
    payload: CandidateUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    resp = (
        supabase.table("candidates")
        .update(updates)
        .eq("id", candidate_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return resp.data[0]


@router.delete("/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_candidate(
    candidate_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("candidates")
        .delete()
        .eq("id", candidate_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Candidate not found")
