from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import TenantContext, get_current_tenant_context
from app.db.session import get_db
from app.models.chatbot import Chatbot
from app.models.conversation import Conversation, Feedback, Message
from app.models.knowledge import KnowledgeSource

router = APIRouter(tags=["analytics"])


@router.get("/conversations")
def list_conversations(
    chatbot_id: Optional[str] = Query(default=None),
    channel: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    q = (
        db.query(Conversation, Chatbot.name)
        .join(Chatbot, Chatbot.id == Conversation.chatbot_id)
        .filter(Conversation.tenant_id == ctx.tenant.id)
    )
    if chatbot_id:
        q = q.filter(Conversation.chatbot_id == chatbot_id)
    if channel:
        q = q.filter(Conversation.channel == channel)

    rows = q.order_by(Conversation.last_message_at.desc()).limit(limit).all()
    return [
        {
            "id": conv.id,
            "chatbot_id": conv.chatbot_id,
            "chatbot_name": bot_name,
            "visitor_id": conv.visitor_id,
            "visitor_name": conv.visitor_name,
            "visitor_email": conv.visitor_email,
            "channel": conv.channel,
            "page_url": conv.page_url,
            "status": conv.status,
            "message_count": conv.message_count,
            "answered_count": conv.answered_count,
            "unanswered_count": conv.unanswered_count,
            "started_at": conv.started_at,
            "last_message_at": conv.last_message_at,
        }
        for conv, bot_name in rows
    ]


@router.get("/conversations/{conversation_id}")
def get_conversation_detail(
    conversation_id: str,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.tenant_id == ctx.tenant.id)
        .first()
    )
    if conv is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    messages = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id, Message.tenant_id == ctx.tenant.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    feedback_items = (
        db.query(Feedback)
        .filter(Feedback.conversation_id == conv.id, Feedback.tenant_id == ctx.tenant.id)
        .all()
    )

    return {
        "id": conv.id,
        "chatbot_id": conv.chatbot_id,
        "visitor_id": conv.visitor_id,
        "visitor_name": conv.visitor_name,
        "visitor_email": conv.visitor_email,
        "channel": conv.channel,
        "page_url": conv.page_url,
        "status": conv.status,
        "started_at": conv.started_at,
        "last_message_at": conv.last_message_at,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "is_answered": m.is_answered,
                "confidence_score": m.confidence_score,
                "response_time_ms": m.response_time_ms,
                "citations": m.citations_json,
                "created_at": m.created_at,
            }
            for m in messages
        ],
        "feedback": [
            {"id": f.id, "rating": f.rating, "comment": f.comment, "created_at": f.created_at}
            for f in feedback_items
        ],
    }


@router.get("/analytics/overview")
def get_analytics_overview(
    chatbot_id: Optional[str] = Query(default=None),
    days: int = Query(default=30, ge=7, le=365),
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    tid = ctx.tenant.id
    conv_q = db.query(Conversation).filter(Conversation.tenant_id == tid)
    msg_q = db.query(Message).filter(Message.tenant_id == tid)
    fb_q = db.query(Feedback).filter(Feedback.tenant_id == tid)
    bot_q = db.query(Chatbot).filter(Chatbot.tenant_id == tid)
    src_q = db.query(KnowledgeSource).filter(KnowledgeSource.tenant_id == tid)

    if chatbot_id:
        conv_q = conv_q.filter(Conversation.chatbot_id == chatbot_id)
        msg_q = msg_q.filter(Message.chatbot_id == chatbot_id)
        fb_q = fb_q.filter(Feedback.chatbot_id == chatbot_id)
        bot_q = bot_q.filter(Chatbot.id == chatbot_id)
        src_q = src_q.filter(KnowledgeSource.chatbot_id == chatbot_id)

    total_conversations = conv_q.count()
    unique_visitors = conv_q.with_entities(func.count(func.distinct(Conversation.visitor_id))).scalar() or 0
    total_messages = msg_q.count()

    assistant_msgs = msg_q.filter(Message.role == "assistant").all()
    answered_questions = sum(1 for m in assistant_msgs if m.is_answered)
    unanswered_questions = sum(1 for m in assistant_msgs if not m.is_answered)

    latencies = [m.response_time_ms for m in assistant_msgs if m.response_time_ms is not None]
    avg_response_time_ms = round(sum(latencies) / len(latencies)) if latencies else 0

    feedbacks = fb_q.all()
    if feedbacks:
        avg_rating = sum(f.rating for f in feedbacks) / len(feedbacks)
        csat_percent = round((avg_rating / 5.0) * 100.0, 1)
    else:
        csat_percent = 0.0

    # Daily activity (last N days)
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)
    recent_msgs = msg_q.filter(Message.created_at >= cutoff).all()
    recent_convs = conv_q.filter(Conversation.started_at >= cutoff).all()

    daily_map: dict[str, dict] = {}
    for i in range(min(days, 30)):
        d_str = (now - timedelta(days=min(days, 30) - 1 - i)).strftime("%Y-%m-%d")
        daily_map[d_str] = {
            "date": d_str,
            "conversations": 0,
            "messages": 0,
            "answered": 0,
            "unanswered": 0,
        }

    for c in recent_convs:
        key = c.started_at.strftime("%Y-%m-%d")
        if key in daily_map:
            daily_map[key]["conversations"] += 1

    for m in recent_msgs:
        key = m.created_at.strftime("%Y-%m-%d")
        if key in daily_map:
            daily_map[key]["messages"] += 1
            if m.role == "assistant":
                if m.is_answered:
                    daily_map[key]["answered"] += 1
                else:
                    daily_map[key]["unanswered"] += 1

    # Monthly activity (last 6 months)
    monthly_map: dict[str, dict] = defaultdict(lambda: {"month": "", "conversations": 0, "messages": 0})
    all_convs = conv_q.all()
    all_msgs = msg_q.all()
    for c in all_convs:
        m_key = c.started_at.strftime("%Y-%m")
        monthly_map[m_key]["month"] = m_key
        monthly_map[m_key]["conversations"] += 1
    for m in all_msgs:
        m_key = m.created_at.strftime("%Y-%m")
        monthly_map[m_key]["month"] = m_key
        monthly_map[m_key]["messages"] += 1
    monthly_activity = sorted(monthly_map.values(), key=lambda x: x["month"])[-6:]

    # Unanswered user questions (find user message right before each unanswered assistant message)
    unanswered_list = []
    unanswered_bot_msgs = [m for m in assistant_msgs if not m.is_answered][-20:]
    for bmsg in reversed(unanswered_bot_msgs):
        prev_user = (
            db.query(Message)
            .filter(
                Message.conversation_id == bmsg.conversation_id,
                Message.role == "user",
                Message.created_at <= bmsg.created_at,
            )
            .order_by(Message.created_at.desc())
            .first()
        )
        if prev_user:
            unanswered_list.append(
                {
                    "message_id": prev_user.id,
                    "conversation_id": bmsg.conversation_id,
                    "chatbot_id": bmsg.chatbot_id,
                    "question": prev_user.content,
                    "asked_at": prev_user.created_at,
                }
            )

    return {
        "total_chatbots": bot_q.count(),
        "published_chatbots": bot_q.filter(Chatbot.status == "published").count(),
        "knowledge_sources": src_q.count(),
        "total_conversations": total_conversations,
        "unique_visitors": unique_visitors,
        "total_messages": total_messages,
        "answered_questions": answered_questions,
        "unanswered_questions": unanswered_questions,
        "avg_response_time_ms": avg_response_time_ms,
        "customer_satisfaction_percent": csat_percent,
        "feedback_count": len(feedbacks),
        "daily_activity": list(daily_map.values()),
        "monthly_activity": monthly_activity,
        "recent_unanswered": unanswered_list,
    }
