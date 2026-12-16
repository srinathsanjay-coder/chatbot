import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import TenantContext, get_current_tenant_context, require_tenant_admin
from app.db.session import get_db
from app.models.billing import Payment, Plan, Subscription, UsageRecord
from app.models.chatbot import Chatbot
from app.models.knowledge import KnowledgeSource
from app.schemas.api import SubscriptionUpgradeRequest
from app.services.audit import record_audit_log
from app.services.seed import seed_default_plans

router = APIRouter(prefix="/billing", tags=["billing"])


@router.get("/plans")
def list_plans(db: Session = Depends(get_db)):
    seed_default_plans(db)
    plans = db.query(Plan).filter(Plan.is_active == True).order_by(Plan.price_monthly_usd.asc()).all()  # noqa: E712
    return [
        {
            "id": p.id,
            "code": p.code,
            "name": p.name,
            "description": p.description,
            "price_monthly_usd": p.price_monthly_usd,
            "price_yearly_usd": p.price_yearly_usd,
            "max_chatbots": p.max_chatbots,
            "max_messages_per_month": p.max_messages_per_month,
            "max_knowledge_sources": p.max_knowledge_sources,
            "max_storage_mb": p.max_storage_mb,
            "custom_branding": p.custom_branding,
            "api_access": p.api_access,
        }
        for p in plans
    ]


@router.get("/subscription")
def get_current_subscription(
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    seed_default_plans(db)
    sub = db.query(Subscription).filter(Subscription.tenant_id == ctx.tenant.id).first()
    if sub is None:
        free_plan = db.query(Plan).filter(Plan.code == "free").first()
        now = datetime.now(timezone.utc)
        sub = Subscription(
            tenant_id=ctx.tenant.id,
            plan_id=free_plan.id,
            status="active",
            billing_cycle="monthly",
            current_period_start=now,
            current_period_end=now + timedelta(days=30),
        )
        db.add(sub)
        db.commit()
        db.refresh(sub)

    plan = db.query(Plan).filter(Plan.id == sub.plan_id).first()
    period = datetime.now(timezone.utc).strftime("%Y-%m")
    ai_requests = (
        db.query(func.count(UsageRecord.id))
        .filter(
            UsageRecord.tenant_id == ctx.tenant.id,
            UsageRecord.period_month == period,
            UsageRecord.metric_type == "ai_request",
        )
        .scalar()
        or 0
    )
    chatbots_used = db.query(Chatbot).filter(Chatbot.tenant_id == ctx.tenant.id).count()
    sources_used = db.query(KnowledgeSource).filter(KnowledgeSource.tenant_id == ctx.tenant.id).count()

    return {
        "subscription": {
            "id": sub.id,
            "status": sub.status,
            "billing_cycle": sub.billing_cycle,
            "current_period_start": sub.current_period_start,
            "current_period_end": sub.current_period_end,
            "cancel_at_period_end": sub.cancel_at_period_end,
        },
        "plan": {
            "id": plan.id,
            "code": plan.code,
            "name": plan.name,
            "price_monthly_usd": plan.price_monthly_usd,
            "price_yearly_usd": plan.price_yearly_usd,
            "max_chatbots": plan.max_chatbots,
            "max_messages_per_month": plan.max_messages_per_month,
            "max_knowledge_sources": plan.max_knowledge_sources,
            "max_storage_mb": plan.max_storage_mb,
            "custom_branding": plan.custom_branding,
            "api_access": plan.api_access,
        },
        "usage": {
            "chatbots_used": chatbots_used,
            "sources_used": sources_used,
            "ai_requests_this_month": ai_requests,
        },
    }


@router.post("/upgrade")
def upgrade_subscription(
    payload: SubscriptionUpgradeRequest,
    request: Request,
    ctx: TenantContext = Depends(require_tenant_admin),
    db: Session = Depends(get_db),
):
    seed_default_plans(db)
    plan = db.query(Plan).filter(Plan.code == payload.plan_code, Plan.is_active == True).first()  # noqa: E712
    if plan is None:
        raise HTTPException(status_code=404, detail="Selected subscription plan not found.")

    sub = db.query(Subscription).filter(Subscription.tenant_id == ctx.tenant.id).first()
    now = datetime.now(timezone.utc)
    days = 365 if payload.billing_cycle == "yearly" else 30
    if sub is None:
        sub = Subscription(
            tenant_id=ctx.tenant.id,
            plan_id=plan.id,
            status="active",
            billing_cycle=payload.billing_cycle,
            current_period_start=now,
            current_period_end=now + timedelta(days=days),
        )
        db.add(sub)
        db.flush()
    else:
        sub.plan_id = plan.id
        sub.billing_cycle = payload.billing_cycle
        sub.status = "active"
        sub.current_period_start = now
        sub.current_period_end = now + timedelta(days=days)

    amount = plan.price_yearly_usd if payload.billing_cycle == "yearly" else plan.price_monthly_usd
    if amount > 0:
        payment = Payment(
            tenant_id=ctx.tenant.id,
            subscription_id=sub.id,
            amount_usd=amount,
            currency="USD",
            status="succeeded",
            payment_method="card",
            invoice_number=f"INV-{now.strftime('%Y%m')}-{secrets.token_hex(3).upper()}",
            paid_at=now,
        )
        db.add(payment)

    record_audit_log(
        db,
        action="subscription.updated",
        resource_type="subscription",
        resource_id=sub.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        details={"plan_code": plan.code, "billing_cycle": payload.billing_cycle, "amount_usd": amount},
        request=request,
    )
    db.commit()
    return {"status": "ok", "plan_code": plan.code, "plan_name": plan.name, "amount_usd": amount}


@router.get("/payments")
def list_payments(
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Payment)
        .filter(Payment.tenant_id == ctx.tenant.id)
        .order_by(Payment.created_at.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "invoice_number": p.invoice_number,
            "amount_usd": p.amount_usd,
            "currency": p.currency,
            "status": p.status,
            "payment_method": p.payment_method,
            "paid_at": p.paid_at,
            "created_at": p.created_at,
        }
        for p in rows
    ]
