from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.firebase import FirebaseIdentity, verify_firebase_id_token
from app.core.security import rate_limiter
from app.db.session import get_db, set_rls_admin_bypass, set_rls_tenant_context
from app.models.auth import Tenant, TenantMember, User

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class TenantContext:
    user: User
    tenant: Tenant
    membership: TenantMember


def _sync_user_from_identity(db: Session, identity: FirebaseIdentity) -> User:
    settings = get_settings()
    user = db.query(User).filter(User.firebase_uid == identity.uid).first()
    now = datetime.now(timezone.utc)
    is_bootstrap_admin = identity.email.lower() in settings.super_admin_email_set

    if user is None:
        # Check if same email exists (e.g. linked provider)
        user = db.query(User).filter(User.email == identity.email.lower()).first()
        if user is not None:
            user.firebase_uid = identity.uid
            user.email_verified = user.email_verified or identity.email_verified
            if identity.picture and not user.avatar_url:
                user.avatar_url = identity.picture
            user.auth_provider = identity.sign_in_provider
            user.last_login_at = now
            if is_bootstrap_admin:
                user.is_super_admin = True
        else:
            user = User(
                firebase_uid=identity.uid,
                email=identity.email.lower(),
                full_name=identity.name,
                avatar_url=identity.picture,
                email_verified=identity.email_verified,
                auth_provider=identity.sign_in_provider,
                is_super_admin=is_bootstrap_admin,
                is_active=True,
                last_login_at=now,
            )
            db.add(user)
        db.commit()
        db.refresh(user)
    else:
        changed = False
        if identity.email_verified and not user.email_verified:
            user.email_verified = True
            changed = True
        if identity.picture and user.avatar_url != identity.picture:
            user.avatar_url = identity.picture
            changed = True
        if is_bootstrap_admin and not user.is_super_admin:
            user.is_super_admin = True
            changed = True
        user.last_login_at = now
        changed = True
        if changed:
            db.commit()
            db.refresh(user)

    return user


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization Bearer token.",
        )

    identity = verify_firebase_id_token(credentials.credentials)
    rate_limiter.check(f"user:{identity.uid}", limit=get_settings().RATE_LIMIT_PER_MINUTE)

    user = _sync_user_from_identity(db, identity)
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Please contact support.",
        )
    return user


def get_current_tenant_context(
    x_tenant_id: Optional[str] = Header(default=None, alias="X-Tenant-ID"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TenantContext:
    query = (
        db.query(TenantMember, Tenant)
        .join(Tenant, TenantMember.tenant_id == Tenant.id)
        .filter(
            TenantMember.user_id == current_user.id,
            TenantMember.status == "active",
        )
    )

    if x_tenant_id:
        row = query.filter(Tenant.id == x_tenant_id).first()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: you are not a member of the requested business workspace.",
            )
    else:
        row = query.order_by(TenantMember.created_at.asc()).first()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No business workspace found. Complete onboarding first.",
            )

    membership, tenant = row
    if tenant.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This business workspace is currently suspended.",
        )

    set_rls_tenant_context(db, tenant.id)
    return TenantContext(user=current_user, tenant=tenant, membership=membership)


def require_tenant_admin(ctx: TenantContext = Depends(get_current_tenant_context)) -> TenantContext:
    if ctx.membership.role not in {"owner", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin or owner role is required for this action.",
        )
    return ctx


def require_super_admin(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    if not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Admin privileges are required.",
        )
    set_rls_admin_bypass(db, True)
    return current_user
