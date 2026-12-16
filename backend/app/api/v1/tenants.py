import re
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.deps import TenantContext, get_current_tenant_context, get_current_user, require_tenant_admin
from app.db.session import get_db
from app.models.auth import Tenant, TenantMember, User
from app.models.billing import Plan, Subscription
from app.schemas.api import OnboardingTenantCreate, TenantSummary, TenantUpdate
from app.services.audit import record_audit_log
from app.services.seed import seed_default_plans

router = APIRouter(prefix="/tenants", tags=["tenants"])


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "workspace"
    return f"{base[:60]}-{secrets.token_hex(3)}"


@router.get("", response_model=list[TenantSummary])
def list_my_tenants(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Tenant, TenantMember.role)
        .join(TenantMember, TenantMember.tenant_id == Tenant.id)
        .filter(TenantMember.user_id == current_user.id, TenantMember.status == "active")
        .order_by(Tenant.created_at.asc())
        .all()
    )
    return [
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


@router.post("", response_model=TenantSummary, status_code=status.HTTP_201_CREATED)
def create_tenant_workspace(
    payload: OnboardingTenantCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seed_default_plans(db)
    free_plan = db.query(Plan).filter(Plan.code == "free").first()
    if free_plan is None:
        raise HTTPException(status_code=500, detail="Default subscription plans are missing.")

    tenant = Tenant(
        name=payload.name.strip(),
        slug=_slugify(payload.name),
        industry=payload.industry.strip(),
        website_url=payload.website_url.strip() if payload.website_url else None,
        company_size=payload.company_size,
        country=payload.country,
        description=payload.description,
        status="active",
        created_by_user_id=current_user.id,
    )
    db.add(tenant)
    db.flush()

    member = TenantMember(
        tenant_id=tenant.id,
        user_id=current_user.id,
        role="owner",
        status="active",
    )
    db.add(member)

    now = datetime.now(timezone.utc)
    sub = Subscription(
        tenant_id=tenant.id,
        plan_id=free_plan.id,
        status="active",
        billing_cycle="monthly",
        current_period_start=now,
        current_period_end=now + timedelta(days=30),
    )
    db.add(sub)

    record_audit_log(
        db,
        action="tenant.created",
        resource_type="tenant",
        resource_id=tenant.id,
        tenant_id=tenant.id,
        user_id=current_user.id,
        details={"name": tenant.name, "industry": tenant.industry},
        request=request,
    )
    db.commit()
    db.refresh(tenant)

    return TenantSummary(
        id=tenant.id,
        name=tenant.name,
        slug=tenant.slug,
        industry=tenant.industry,
        website_url=tenant.website_url,
        company_size=tenant.company_size,
        country=tenant.country,
        description=tenant.description,
        status=tenant.status,
        role="owner",
    )


@router.get("/current", response_model=TenantSummary)
def get_current_tenant(ctx: TenantContext = Depends(get_current_tenant_context)):
    t = ctx.tenant
    return TenantSummary(
        id=t.id,
        name=t.name,
        slug=t.slug,
        industry=t.industry,
        website_url=t.website_url,
        company_size=t.company_size,
        country=t.country,
        description=t.description,
        status=t.status,
        role=ctx.membership.role,
    )


@router.patch("/current", response_model=TenantSummary)
def update_current_tenant(
    payload: TenantUpdate,
    request: Request,
    ctx: TenantContext = Depends(require_tenant_admin),
    db: Session = Depends(get_db),
):
    t = ctx.tenant
    for field in ["name", "industry", "website_url", "company_size", "country", "description"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(t, field, val.strip() if isinstance(val, str) else val)

    record_audit_log(
        db,
        action="tenant.updated",
        resource_type="tenant",
        resource_id=t.id,
        tenant_id=t.id,
        user_id=ctx.user.id,
        request=request,
    )
    db.commit()
    db.refresh(t)

    return TenantSummary(
        id=t.id,
        name=t.name,
        slug=t.slug,
        industry=t.industry,
        website_url=t.website_url,
        company_size=t.company_size,
        country=t.country,
        description=t.description,
        status=t.status,
        role=ctx.membership.role,
    )


@router.get("/current/members")
def list_tenant_members(
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(TenantMember, User)
        .join(User, User.id == TenantMember.user_id)
        .filter(TenantMember.tenant_id == ctx.tenant.id)
        .all()
    )
    return [
        {
            "id": m.id,
            "user_id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "role": m.role,
            "status": m.status,
            "created_at": m.created_at,
        }
        for m, u in rows
    ]
