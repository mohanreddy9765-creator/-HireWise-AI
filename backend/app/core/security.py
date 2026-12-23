from dataclasses import dataclass
from functools import lru_cache
import jwt
from jwt import PyJWKClient
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import get_settings
from app.core.logging import logger
from app.db.supabase import get_supabase_auth_client

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class AuthenticatedUser:
    id: str
    email: str | None = None


@lru_cache
def _get_jwks_client() -> PyJWKClient:
    settings = get_settings()
    jwks_url = f"{settings.clean_supabase_url}/auth/v1/.well-known/jwks.json"
    return PyJWKClient(jwks_url, cache_keys=True, lifespan=3600, timeout=30)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser:
    """Verify Supabase JWT locally via JWKS (with remote Supabase Auth fallback)."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
        )

    token = credentials.credentials
    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "")

        # Fast local verification for asymmetric Supabase JWTs (ES256 / RS256)
        if alg in ("ES256", "RS256"):
            try:
                signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
                payload = jwt.decode(
                    token,
                    signing_key.key,
                    algorithms=[alg],
                    audience="authenticated",
                )
                user_id = payload.get("sub")
                if not user_id:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Invalid token subject",
                    )
                return AuthenticatedUser(id=str(user_id), email=payload.get("email"))
            except jwt.ExpiredSignatureError:
                raise
            except HTTPException:
                raise
            except Exception as jwks_exc:
                logger.warning("JWKS local verify failed (%s), falling back to Supabase Auth API", jwks_exc)

        # Fallback for HS256 or when JWKS fetch fails
        supabase = get_supabase_auth_client()
        response = supabase.auth.get_user(token)
        if not response or not response.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token",
            )
        return AuthenticatedUser(id=str(response.user.id), email=response.user.email)

    except HTTPException:
        raise
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        ) from exc
    except Exception as exc:
        logger.warning("JWT verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication failed: {str(exc)}",
        ) from exc
