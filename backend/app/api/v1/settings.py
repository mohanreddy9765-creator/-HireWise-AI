from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin
from app.schemas.settings import ProfileUpdate, RecruiterSettingsUpdate

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("")
async def get_settings_and_profile(user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()

    profile_resp = supabase.table("profiles").select("*").eq("id", user.id).execute()
    if not profile_resp.data:
        profile = (
            supabase.table("profiles")
            .insert({"id": user.id, "full_name": user.email or "Recruiter"})
            .execute()
            .data[0]
        )
    else:
        profile = profile_resp.data[0]

    settings_resp = (
        supabase.table("recruiter_settings")
        .select("*")
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not settings_resp.data:
        rec_settings = (
            supabase.table("recruiter_settings")
            .insert({"recruiter_id": user.id})
            .execute()
            .data[0]
        )
    else:
        rec_settings = settings_resp.data[0]

    return {"profile": profile, "settings": rec_settings}


@router.put("")
async def update_settings(
    payload: RecruiterSettingsUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    data = payload.model_dump()
    data["recruiter_id"] = user.id
    data["updated_at"] = datetime.now(timezone.utc).isoformat()

    resp = (
        supabase.table("recruiter_settings")
        .upsert(data, on_conflict="recruiter_id")
        .execute()
    )
    return resp.data[0]


@router.patch("/profile")
async def update_profile(
    payload: ProfileUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    updates = payload.model_dump(exclude_unset=True)
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    resp = (
        supabase.table("profiles")
        .update(updates)
        .eq("id", user.id)
        .execute()
    )
    return resp.data[0]
