from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import require_super_admin
from app.db.session import get_db
from app.models.auth import Tenant, TenantMember, User
from app.models.billing import Payment, Plan, Subscription, UsageRecord
from app.models.chatbot import Chatbot
from app.models.conversation import Conversation
from app.models.platform import AuditLog
from app.schemas.api import AdminPlanOverrideRequest, AdminTenantStatusUpdate, AdminUserStatusUpdate
from app.services.audit import record_audit_log

router = APIRouter(prefix="/admin", tags=["super-admin"])


@router.get("/overview")
def admin_overview(
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    total_businesses = db.query(Tenant).count()
    total_chatbots = db.query(Chatbot).count()
    active_chatbots = db.query(Chatbot).filter(Chatbot.status == "published", Chatbot.is_active == True).count()  # noqa: E712
    total_conversations = db.query(Conversation).count()
    total_ai_requests = (
        db.query(func.count(UsageRecord.id))
        .filter(UsageRecord.metric_type == "ai_request")
        .scalar()
        or 0
    )
    revenue_usd = (
        db.query(func.coalesce(func.sum(Payment.amount_usd), 0.0))
        .filter(Payment.status == "succeeded")
        .scalar()
        or 0.0
    )
    ai_expenditure_usd = (
        db.query(func.coalesce(func.sum(UsageRecord.cost_usd), 0.0)).scalar() or 0.0
    )

    # Monthly revenue & AI cost trend
    payments = db.query(Payment).filter(Payment.status == "succeeded").all()
    usage_rows = db.query(UsageRecord).all()
    monthly_map: dict[str, dict] = {}
    for p in payments:
        m = p.created_at.strftime("%Y-%m")
        monthly_map.setdefault(m, {"month": m, "revenue": 0.0, "ai_cost": 0.0, "requests": 0})
        monthly_map[m]["revenue"] += float(p.amount_usd)
    for u in usage_rows:
        m = u.period_month
        monthly_map.setdefault(m, {"month": m, "revenue": 0.0, "ai_cost": 0.0, "requests": 0})
        monthly_map[m]["ai_cost"] += float(u.cost_usd)
        if u.metric_type == "ai_request":
            monthly_map[m]["requests"] += 1

    return {
        "total_users": total_users,
        "total_businesses": total_businesses,
        "total_chatbots": total_chatbots,
        "active_chatbots": active_chatbots,
        "total_conversations": total_conversations,
        "total_ai_requests": total_ai_requests,
        "revenue_usd": round(float(revenue_usd), 2),
        "ai_expenditure_usd": round(float(ai_expenditure_usd), 4),
        "monthly_financials": sorted(monthly_map.values(), key=lambda x: x["month"])[-12:],
    }


@router.get("/users")
def admin_list_users(
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "auth_provider": u.auth_provider,
            "email_verified": u.email_verified,
            "is_super_admin": u.is_super_admin,
            "is_active": u.is_active,
            "last_login_at": u.last_login_at,
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.patch("/users/{user_id}/status")
def admin_update_user_status(
    user_id: str,
    payload: AdminUserStatusUpdate,
    request: Request,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin_user.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="You cannot suspend your own Super Admin account.")
    user.is_active = payload.is_active
    record_audit_log(
        db,
        action="admin.user_status_updated",
        resource_type="user",
        resource_id=user.id,
        user_id=admin_user.id,
        details={"is_active": payload.is_active},
        request=request,
    )
    db.commit()
    return {"id": user.id, "is_active": user.is_active}


@router.get("/tenants")
def admin_list_tenants(
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    tenants = db.query(Tenant).order_by(Tenant.created_at.desc()).all()
    result = []
    for t in tenants:
        bot_count = db.query(Chatbot).filter(Chatbot.tenant_id == t.id).count()
        member_count = db.query(TenantMember).filter(TenantMember.tenant_id == t.id).count()
        sub = db.query(Subscription).filter(Subscription.tenant_id == t.id).first()
        plan = db.query(Plan).filter(Plan.id == sub.plan_id).first() if sub else None
        result.append(
            {
                "id": t.id,
                "name": t.name,
                "slug": t.slug,
                "industry": t.industry,
                "status": t.status,
                "member_count": member_count,
                "chatbot_count": bot_count,
                "plan_code": plan.code if plan else "free",
                "plan_name": plan.name if plan else "Starter Free",
                "created_at": t.created_at,
            }
        )
    return result


@router.patch("/tenants/{tenant_id}/status")
def admin_update_tenant_status(
    tenant_id: str,
    payload: AdminTenantStatusUpdate,
    request: Request,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found.")
    tenant.status = payload.status
    record_audit_log(
        db,
        action="admin.tenant_status_updated",
        resource_type="tenant",
        resource_id=tenant.id,
        tenant_id=tenant.id,
        user_id=admin_user.id,
        details={"status": payload.status},
        request=request,
    )
    db.commit()
    return {"id": tenant.id, "status": tenant.status}


@router.post("/tenants/{tenant_id}/plan")
def admin_override_tenant_plan(
    tenant_id: str,
    payload: AdminPlanOverrideRequest,
    request: Request,
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found.")
    plan = db.query(Plan).filter(Plan.code == payload.plan_code).first()
    if plan is None:
        raise HTTPException(status_code=404, detail="Plan not found.")

    sub = db.query(Subscription).filter(Subscription.tenant_id == tenant.id).first()
    now = datetime.now(timezone.utc)
    if sub is None:
        sub = Subscription(
            tenant_id=tenant.id,
            plan_id=plan.id,
            status="active",
            billing_cycle="monthly",
            current_period_start=now,
            current_period_end=now + timedelta(days=30),
        )
        db.add(sub)
    else:
        sub.plan_id = plan.id
        sub.status = "active"

    record_audit_log(
        db,
        action="admin.plan_overridden",
        resource_type="tenant",
        resource_id=tenant.id,
        tenant_id=tenant.id,
        user_id=admin_user.id,
        details={"plan_code": plan.code},
        request=request,
    )
    db.commit()
    return {"tenant_id": tenant.id, "plan_code": plan.code}


@router.get("/chatbots")
def admin_list_chatbots(
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Chatbot, Tenant.name)
        .join(Tenant, Tenant.id == Chatbot.tenant_id)
        .order_by(Chatbot.created_at.desc())
        .all()
    )
    return [
        {
            "id": b.id,
            "name": b.name,
            "tenant_id": b.tenant_id,
            "tenant_name": t_name,
            "purpose": b.purpose,
            "status": b.status,
            "is_active": b.is_active,
            "total_conversations": b.total_conversations,
            "total_messages": b.total_messages,
            "created_at": b.created_at,
        }
        for b, t_name in rows
    ]


@router.get("/audit-logs")
def admin_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    admin_user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "tenant_id": l.tenant_id,
            "user_id": l.user_id,
            "action": l.action,
            "resource_type": l.resource_type,
            "resource_id": l.resource_id,
            "ip_address": l.ip_address,
            "details": l.details_json,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/settings")
def admin_system_settings(admin_user: User = Depends(require_super_admin)):
    s = get_settings()
    return {
        "app_name": s.APP_NAME,
        "environment": s.ENVIRONMENT,
        "llm_provider": s.LLM_PROVIDER,
        "llm_model": s.LLM_MODEL,
        "embedding_model": s.EMBEDDING_MODEL,
        "embedding_dimension": s.EMBEDDING_DIMENSION,
        "llm_configured": bool(s.LLM_API_KEY),
        "firebase_configured": bool(s.FIREBASE_PROJECT_ID or s.FIREBASE_SERVICE_ACCOUNT_JSON),
        "storage_backend": s.STORAGE_BACKEND,
        "rate_limit_per_minute": s.RATE_LIMIT_PER_MINUTE,
        "public_chat_rate_limit_per_minute": s.PUBLIC_CHAT_RATE_LIMIT_PER_MINUTE,
    }
