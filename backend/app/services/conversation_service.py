from datetime import datetime, timezone
from typing import Optional

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import hash_ip
from app.models.chatbot import Chatbot, ChatbotSetting
from app.models.conversation import Conversation, Message
from app.models.platform import Integration
from app.services.ai_engine import LLMConfigurationError, generate_rag_response


async def _dispatch_webhooks(db: Session, *, tenant_id: str, chatbot_id: str, payload: dict) -> None:
    hooks = (
        db.query(Integration)
        .filter(
            Integration.tenant_id == tenant_id,
            Integration.is_enabled == True,  # noqa: E712
            Integration.provider.in_(["webhook", "slack", "zapier"]),
        )
        .all()
    )
    for hook in hooks:
        if hook.chatbot_id and hook.chatbot_id != chatbot_id:
            continue
        url = (hook.config_json or {}).get("webhook_url")
        if not url or not str(url).startswith(("https://", "http://")):
            continue
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                await client.post(str(url), json=payload)
            hook.last_triggered_at = datetime.now(timezone.utc)
        except Exception:
            pass


async def handle_chat_turn(
    db: Session,
    *,
    chatbot: Chatbot,
    user_message: str,
    visitor_id: str,
    conversation_id: Optional[str] = None,
    channel: str = "widget",
    page_url: Optional[str] = None,
    visitor_name: Optional[str] = None,
    visitor_email: Optional[str] = None,
    user_agent: Optional[str] = None,
    client_ip: Optional[str] = None,
) -> dict:
    settings_row = db.query(ChatbotSetting).filter(ChatbotSetting.chatbot_id == chatbot.id).first()
    if settings_row is None:
        settings_row = ChatbotSetting(chatbot_id=chatbot.id, tenant_id=chatbot.tenant_id, bot_name=chatbot.name)
        db.add(settings_row)
        db.commit()
        db.refresh(settings_row)

    conv: Optional[Conversation] = None
    if conversation_id:
        conv = (
            db.query(Conversation)
            .filter(
                Conversation.id == conversation_id,
                Conversation.chatbot_id == chatbot.id,
                Conversation.tenant_id == chatbot.tenant_id,
            )
            .first()
        )

    now = datetime.now(timezone.utc)
    if conv is None:
        conv = Conversation(
            tenant_id=chatbot.tenant_id,
            chatbot_id=chatbot.id,
            visitor_id=visitor_id,
            visitor_name=visitor_name,
            visitor_email=visitor_email,
            channel=channel,
            page_url=page_url,
            user_agent=user_agent,
            ip_hash=hash_ip(client_ip),
            started_at=now,
            last_message_at=now,
        )
        db.add(conv)
        db.flush()
        chatbot.total_conversations += 1
    else:
        if visitor_name and not conv.visitor_name:
            conv.visitor_name = visitor_name
        if visitor_email and not conv.visitor_email:
            conv.visitor_email = visitor_email

    prior_msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in prior_msgs[-10:]]

    user_msg_row = Message(
        tenant_id=chatbot.tenant_id,
        conversation_id=conv.id,
        chatbot_id=chatbot.id,
        role="user",
        content=user_message.strip(),
        is_answered=True,
    )
    db.add(user_msg_row)
    db.flush()

    try:
        rag = await generate_rag_response(
            db,
            chatbot=chatbot,
            settings_row=settings_row,
            user_query=user_message,
            history=history,
        )
    except LLMConfigurationError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except httpx.HTTPStatusError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Upstream LLM API error ({exc.response.status_code}). Check your LLM_API_KEY and model settings.",
        )

    bot_msg_row = Message(
        tenant_id=chatbot.tenant_id,
        conversation_id=conv.id,
        chatbot_id=chatbot.id,
        role="assistant",
        content=rag.answer,
        is_answered=rag.is_answered,
        confidence_score=rag.confidence_score,
        response_time_ms=rag.response_time_ms,
        tokens_used=rag.tokens_used,
        estimated_cost_usd=rag.estimated_cost_usd,
        citations_json=rag.citations,
    )
    db.add(bot_msg_row)

    conv.message_count += 2
    if rag.is_answered:
        conv.answered_count += 1
    else:
        conv.unanswered_count += 1
    conv.last_message_at = datetime.now(timezone.utc)
    chatbot.total_messages += 2

    db.commit()
    db.refresh(conv)
    db.refresh(bot_msg_row)

    if not rag.is_answered:
        await _dispatch_webhooks(
            db,
            tenant_id=chatbot.tenant_id,
            chatbot_id=chatbot.id,
            payload={
                "event": "unanswered_question",
                "chatbot_id": chatbot.id,
                "chatbot_name": chatbot.name,
                "conversation_id": conv.id,
                "question": user_message,
            },
        )
        db.commit()

    return {
        "conversation_id": conv.id,
        "message_id": bot_msg_row.id,
        "answer": rag.answer,
        "is_answered": rag.is_answered,
        "confidence_score": rag.confidence_score,
        "citations": rag.citations,
        "response_time_ms": rag.response_time_ms,
        "tokens_used": rag.tokens_used,
    }
