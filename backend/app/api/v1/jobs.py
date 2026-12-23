from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin
from app.schemas.job import JobCreate, JobUpdate

router = APIRouter(prefix="/jobs", tags=["Jobs"])


@router.get("")
async def list_jobs(
    status_filter: str | None = Query(default=None, alias="status"),
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    query = (
        supabase.table("jobs")
        .select("*")
        .eq("recruiter_id", user.id)
        .order("created_at", desc=True)
    )
    if status_filter:
        query = query.eq("status", status_filter)
    return query.execute().data


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_job(
    payload: JobCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    data = payload.model_dump()
    data["recruiter_id"] = user.id
    resp = supabase.table("jobs").insert(data).execute()
    return resp.data[0]


@router.get("/{job_id}")
async def get_job(
    job_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("jobs")
        .select("*")
        .eq("id", job_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Job not found")
    return resp.data[0]


@router.patch("/{job_id}")
async def update_job(
    job_id: str,
    payload: JobUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()

    resp = (
        supabase.table("jobs")
        .update(updates)
        .eq("id", job_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Job not found")
    return resp.data[0]


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_job(
    job_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("jobs")
        .delete()
        .eq("id", job_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Job not found")


@router.get("/{job_id}/rankings")
async def get_job_rankings(
    job_id: str,
    recommendation: str | None = None,
    decision: str | None = None,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    query = (
        supabase.table("screenings")
        .select("*, candidates(id, full_name, email, current_title, total_experience_years, location)")
        .eq("job_id", job_id)
        .eq("recruiter_id", user.id)
        .eq("status", "completed")
        .order("overall_score", desc=True)
    )
    if recommendation:
        query = query.eq("ai_recommendation", recommendation)
    if decision:
        query = query.eq("human_decision", decision)
    return query.execute().data
