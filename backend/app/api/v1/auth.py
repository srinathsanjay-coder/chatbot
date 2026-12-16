from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.auth import Tenant, TenantMember, User
from app.schemas.api import SyncAuthRequest, TenantSummary, UserProfileOut
from app.services.audit import record_audit_log

router = APIRouter(prefix="/auth", tags=["auth"])


def _build_user_profile(db: Session, user: User) -> UserProfileOut:
    rows = (
        db.query(Tenant, TenantMember.role)
        .join(TenantMember, TenantMember.tenant_id == Tenant.id)
        .filter(TenantMember.user_id == user.id, TenantMember.status == "active")
        .order_by(Tenant.created_at.asc())
        .all()
    )
    tenants = [
        TenantSummary(
            id=t.id,
            name=t.name,
            slug=t.slug,
            industry=t.industry,
            website_url=t.website_url,
            company_size=t.company_size,
            country=t.country,
            description=t.description,
            status=t.status,
            role=role,
        )
        for t, role in rows
    ]
    return UserProfileOut(
        id=user.id,
        firebase_uid=user.firebase_uid,
        email=user.email,
        full_name=user.full_name,
        avatar_url=user.avatar_url,
        email_verified=user.email_verified,
        auth_provider=user.auth_provider,
        is_super_admin=user.is_super_admin,
        is_active=user.is_active,
        tenants=tenants,
    )


@router.post("/sync", response_model=UserProfileOut)
def sync_authenticated_user(
    payload: SyncAuthRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name and payload.full_name.strip() and (
        not current_user.full_name or current_user.full_name == current_user.email.split("@")[0]
    ):
        current_user.full_name = payload.full_name.strip()

    record_audit_log(
        db,
        action="user.authenticated",
        resource_type="user",
        resource_id=current_user.id,
        user_id=current_user.id,
        details={"provider": current_user.auth_provider},
        request=request,
    )
    db.commit()
    db.refresh(current_user)
    return _build_user_profile(db, current_user)


@router.get("/me", response_model=UserProfileOut)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _build_user_profile(db, current_user)
