from functools import lru_cache
import httpx
from supabase import create_client, Client
from supabase.client import ClientOptions
from app.core.config import get_settings


def _build_client_options() -> ClientOptions:
    """Configure generous timeouts and retries for Supabase HTTP calls."""
    return ClientOptions(
        httpx_client=httpx.Client(timeout=30.0),
        postgrest_client_timeout=30,
        storage_client_timeout=30,
        postgrest_client_retry=True,
    )


@lru_cache
def get_supabase_admin() -> Client:
    """Return Supabase client using service role key for server-side operations."""
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in backend/.env"
        )
    return create_client(
        settings.clean_supabase_url,
        settings.SUPABASE_SERVICE_ROLE_KEY.strip(),
        options=_build_client_options(),
    )


@lru_cache
def get_supabase_auth_client() -> Client:
    """Return Supabase client using anon key for JWT verification."""
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_ANON_KEY must be configured in backend/.env"
        )
    return create_client(
        settings.clean_supabase_url,
        settings.SUPABASE_ANON_KEY.strip(),
        options=_build_client_options(),
    )
