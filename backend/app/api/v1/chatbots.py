import re
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.deps import TenantContext, get_current_tenant_context
from app.db.session import get_db
from app.models.billing import Plan, Subscription
from app.models.chatbot import Chatbot, ChatbotSetting
from app.schemas.api import ChatbotCreate, ChatbotSettingsUpdate, ChatbotUpdate, ChatTurnRequest
from app.services.audit import record_audit_log
from app.services.conversation_service import handle_chat_turn

router = APIRouter(prefix="/chatbots", tags=["chatbots"])


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "bot"
    return f"{base[:60]}-{secrets.token_hex(3)}"


def _serialize_chatbot(bot: Chatbot, settings_row: ChatbotSetting | None) -> dict:
    return {
        "id": bot.id,
        "tenant_id": bot.tenant_id,
        "name": bot.name,
        "slug": bot.slug,
        "purpose": bot.purpose,
        "description": bot.description,
        "status": bot.status,
        "public_key": bot.public_key,
        "is_active": bot.is_active,
        "total_conversations": bot.total_conversations,
        "total_messages": bot.total_messages,
        "published_at": bot.published_at,
        "created_at": bot.created_at,
        "updated_at": bot.updated_at,
        "settings": {
            "bot_name": settings_row.bot_name,
            "welcome_message": settings_row.welcome_message,
            "fallback_message": settings_row.fallback_message,
            "system_prompt": settings_row.system_prompt,
            "personality": settings_row.personality,
            "language": settings_row.language,
            "primary_color": settings_row.primary_color,
            "secondary_color": settings_row.secondary_color,
            "text_color": settings_row.text_color,
            "position": settings_row.position,
            "avatar_url": settings_row.avatar_url,
            "launcher_text": settings_row.launcher_text,
            "show_citations": settings_row.show_citations,
            "lead_capture_enabled": settings_row.lead_capture_enabled,
            "allowed_domains": settings_row.allowed_domains,
            "temperature": settings_row.temperature,
            "max_context_chunks": settings_row.max_context_chunks,
            "similarity_threshold": settings_row.similarity_threshold,
        }
        if settings_row
        else None,
    }


def get_tenant_chatbot_or_404(db: Session, tenant_id: str, chatbot_id: str) -> Chatbot:
    bot = (
        db.query(Chatbot)
        .filter(Chatbot.id == chatbot_id, Chatbot.tenant_id == tenant_id)
        .first()
    )
    if bot is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chatbot not found.")
    return bot


@router.get("")
def list_chatbots(
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bots = (
        db.query(Chatbot)
        .filter(Chatbot.tenant_id == ctx.tenant.id)
        .order_by(Chatbot.created_at.desc())
        .all()
    )
    return [_serialize_chatbot(b, b.settings) for b in bots]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_chatbot(
    payload: ChatbotCreate,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    # Enforce plan chatbot limit
    sub = db.query(Subscription).filter(Subscription.tenant_id == ctx.tenant.id).first()
    if sub:
        plan = db.query(Plan).filter(Plan.id == sub.plan_id).first()
        if plan:
            existing_count = db.query(Chatbot).filter(Chatbot.tenant_id == ctx.tenant.id).count()
            if existing_count >= plan.max_chatbots:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Your {plan.name} plan allows up to {plan.max_chatbots} chatbot(s). Upgrade to add more.",
                )

    bot = Chatbot(
        tenant_id=ctx.tenant.id,
        name=payload.name.strip(),
        slug=_slugify(payload.name),
        purpose=payload.purpose.strip(),
        description=payload.description,
        status="draft",
        created_by_user_id=ctx.user.id,
    )
    db.add(bot)
    db.flush()

    settings_row = ChatbotSetting(
        chatbot_id=bot.id,
        tenant_id=ctx.tenant.id,
        bot_name=(payload.bot_name or payload.name).strip(),
        welcome_message=payload.welcome_message or "Hello! How can I help you today?",
        fallback_message=payload.fallback_message
        or "I'm sorry, I don't have verified information on that topic yet. Would you like me to connect you with our team?",
        system_prompt=payload.system_prompt
        or "You are a helpful, accurate customer support assistant. Answer strictly from the provided business knowledge base.",
        personality=payload.personality,
        language=payload.language,
        primary_color=payload.primary_color,
        secondary_color=payload.secondary_color,
        position=payload.position,
        launcher_text=payload.launcher_text,
    )
    db.add(settings_row)

    record_audit_log(
        db,
        action="chatbot.created",
        resource_type="chatbot",
        resource_id=bot.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        details={"name": bot.name},
        request=request,
    )
    db.commit()
    db.refresh(bot)
    db.refresh(settings_row)
    return _serialize_chatbot(bot, settings_row)


@router.get("/{chatbot_id}")
def get_chatbot(
    chatbot_id: str,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bot = get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    return _serialize_chatbot(bot, bot.settings)


@router.patch("/{chatbot_id}")
def update_chatbot(
    chatbot_id: str,
    payload: ChatbotUpdate,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bot = get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    for field in ["name", "purpose", "description", "is_active"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(bot, field, val.strip() if isinstance(val, str) else val)
    db.commit()
    db.refresh(bot)
    return _serialize_chatbot(bot, bot.settings)


@router.put("/{chatbot_id}/settings")
def update_chatbot_settings(
    chatbot_id: str,
    payload: ChatbotSettingsUpdate,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bot = get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    settings_row = bot.settings
    if settings_row is None:
        settings_row = ChatbotSetting(chatbot_id=bot.id, tenant_id=ctx.tenant.id, bot_name=bot.name)
        db.add(settings_row)

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(settings_row, field, val)

    record_audit_log(
        db,
        action="chatbot.settings_updated",
        resource_type="chatbot",
        resource_id=bot.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        request=request,
    )
    db.commit()
    db.refresh(bot)
    db.refresh(settings_row)
    return _serialize_chatbot(bot, settings_row)


@router.post("/{chatbot_id}/publish")
def publish_chatbot(
    chatbot_id: str,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bot = get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    bot.status = "published"
    bot.is_active = True
    bot.published_at = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="chatbot.published",
        resource_type="chatbot",
        resource_id=bot.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        request=request,
    )
    db.commit()
    db.refresh(bot)
    return _serialize_chatbot(bot, bot.settings)


@router.post("/{chatbot_id}/unpublish")
def unpublish_chatbot(
    chatbot_id: str,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bot = get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    bot.status = "paused"
    record_audit_log(
        db,
        action="chatbot.unpublished",
        resource_type="chatbot",
        resource_id=bot.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        request=request,
    )
    db.commit()
    db.refresh(bot)
    return _serialize_chatbot(bot, bot.settings)


@router.delete("/{chatbot_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chatbot(
    chatbot_id: str,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bot = get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    record_audit_log(
        db,
        action="chatbot.deleted",
        resource_type="chatbot",
        resource_id=bot.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        details={"name": bot.name},
        request=request,
    )
    db.delete(bot)
    db.commit()


@router.post("/{chatbot_id}/test")
async def test_chatbot(
    chatbot_id: str,
    payload: ChatTurnRequest,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    bot = get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    return await handle_chat_turn(
        db,
        chatbot=bot,
        user_message=payload.message,
        visitor_id=f"tester:{ctx.user.id}",
        conversation_id=payload.conversation_id,
        channel="test",
        visitor_name=ctx.user.full_name,
        visitor_email=ctx.user.email,
        user_agent=request.headers.get("user-agent"),
        client_ip=request.client.host if request.client else None,
    )
