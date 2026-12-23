from fastapi import APIRouter, Depends, Query
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin

router = APIRouter(prefix="/history", tags=["History"])


@router.get("")
async def list_screening_history(
    limit: int = Query(default=100, ge=1, le=500),
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("screening_history")
        .select(
            "*, screenings(id, overall_score, ai_recommendation, jobs(id, title), candidates(id, full_name))"
        )
        .eq("recruiter_id", user.id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return resp.data
