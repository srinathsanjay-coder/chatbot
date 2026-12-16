import uuid
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import rate_limiter
from app.db.session import get_db, set_rls_tenant_context
from app.models.auth import Tenant
from app.models.chatbot import Chatbot, ChatbotSetting
from app.models.conversation import Conversation, Feedback
from app.schemas.api import ChatTurnRequest, FeedbackCreate
from app.services.conversation_service import handle_chat_turn

router = APIRouter(prefix="/public", tags=["public"])


def _get_published_chatbot(db: Session, chatbot_id: str, request: Request) -> tuple[Chatbot, ChatbotSetting]:
    bot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if bot is None or not bot.is_active or bot.status != "published":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chatbot is not published or unavailable.",
        )

    tenant = db.query(Tenant).filter(Tenant.id == bot.tenant_id).first()
    if tenant is None or tenant.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Workspace is unavailable.")

    set_rls_tenant_context(db, bot.tenant_id)

    settings_row = db.query(ChatbotSetting).filter(ChatbotSetting.chatbot_id == bot.id).first()
    if settings_row is None:
        settings_row = ChatbotSetting(chatbot_id=bot.id, tenant_id=bot.tenant_id, bot_name=bot.name)
        db.add(settings_row)
        db.commit()
        db.refresh(settings_row)

    # Check domain allowlist if configured
    allowed = settings_row.allowed_domains or []
    if allowed:
        origin = request.headers.get("origin") or request.headers.get("referer") or ""
        if origin:
            host = (urlparse(origin).hostname or "").lower()
            normalized = [d.lower().strip() for d in allowed if d.strip()]
            if host and host not in {"localhost", "127.0.0.1"} and not any(
                host == d or host.endswith(f".{d}") for d in normalized
            ):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Domain is not authorized for this widget.")

    return bot, settings_row


@router.get("/widget/{chatbot_id}/config")
def get_public_widget_config(
    chatbot_id: str,
    request: Request,
    db: Session = Depends(get_db),
):
    bot, s = _get_published_chatbot(db, chatbot_id, request)
    return {
        "chatbot_id": bot.id,
        "bot_name": s.bot_name,
        "welcome_message": s.welcome_message,
        "primary_color": s.primary_color,
        "secondary_color": s.secondary_color,
        "text_color": s.text_color,
        "position": s.position,
        "avatar_url": s.avatar_url,
        "launcher_text": s.launcher_text,
        "lead_capture_enabled": s.lead_capture_enabled,
        "show_citations": s.show_citations,
        "language": s.language,
    }


@router.post("/chat/{chatbot_id}")
async def public_chat_turn(
    chatbot_id: str,
    payload: ChatTurnRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(
        f"pub:{chatbot_id}:{client_ip}",
        limit=get_settings().PUBLIC_CHAT_RATE_LIMIT_PER_MINUTE,
    )

    bot, _ = _get_published_chatbot(db, chatbot_id, request)
    visitor_id = payload.visitor_id or f"v_{uuid.uuid4().hex[:16]}"
    return await handle_chat_turn(
        db,
        chatbot=bot,
        user_message=payload.message,
        visitor_id=visitor_id,
        conversation_id=payload.conversation_id,
        channel="widget",
        page_url=payload.page_url,
        visitor_name=payload.visitor_name,
        visitor_email=payload.visitor_email,
        user_agent=request.headers.get("user-agent"),
        client_ip=client_ip,
    )


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: FeedbackCreate,
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == payload.conversation_id, Conversation.chatbot_id == payload.chatbot_id)
        .first()
    )
    if conv is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    fb = Feedback(
        tenant_id=conv.tenant_id,
        chatbot_id=conv.chatbot_id,
        conversation_id=conv.id,
        message_id=payload.message_id,
        rating=payload.rating,
        comment=payload.comment,
    )
    db.add(fb)
    db.commit()
    return {"status": "recorded", "id": fb.id}


@router.get("/embed.js")
def serve_embed_script(
    chatbot_id: str = Query(...),
    frontend_url: str = Query(default="http://localhost:3000"),
    primary_color: str = Query(default="#4f46e5"),
    position: str = Query(default="bottom-right"),
    launcher_text: str = Query(default="Chat with us"),
):
    side = "left: 20px;" if position == "bottom-left" else "right: 20px;"
    safe_bot = chatbot_id.replace('"', "").replace("'", "")
    safe_front = frontend_url.rstrip("/").replace('"', "").replace("'", "")
    safe_color = primary_color.replace('"', "").replace("'", "")
    safe_text = launcher_text.replace('"', "").replace("'", "")

    js = f"""(function() {{
  if (window.__aetherbotLoaded) return;
  window.__aetherbotLoaded = true;

  var btn = document.createElement('button');
  btn.id = 'aetherbot-launcher';
  btn.setAttribute('aria-label', '{safe_text}');
  btn.style.cssText = 'position:fixed;bottom:20px;{side}z-index:2147483000;background:{safe_color};color:#fff;border:none;border-radius:9999px;padding:12px 20px;font-family:system-ui,-apple-system,sans-serif;font-size:14px;font-weight:600;box-shadow:0 10px 25px rgba(0,0,0,0.2);cursor:pointer;display:flex;align-items:center;gap:8px;';
  btn.innerHTML = '<span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:#4ade80;"></span><span>{safe_text}</span>';

  var frameWrap = document.createElement('div');
  frameWrap.id = 'aetherbot-container';
  frameWrap.style.cssText = 'position:fixed;bottom:80px;{side}z-index:2147483000;width:390px;max-width:calc(100vw - 32px);height:580px;max-height:calc(100vh - 110px);border-radius:16px;overflow:hidden;box-shadow:0 20px 50px rgba(15,23,42,0.25);display:none;background:#fff;border:1px solid #e2e8f0;';

  var iframe = document.createElement('iframe');
  iframe.src = '{safe_front}/chat/{safe_bot}?embed=1';
  iframe.style.cssText = 'width:100%;height:100%;border:0;';
  iframe.allow = 'clipboard-write';
  frameWrap.appendChild(iframe);

  var open = false;
  btn.addEventListener('click', function() {{
    open = !open;
    frameWrap.style.display = open ? 'block' : 'none';
  }});

  document.body.appendChild(frameWrap);
  document.body.appendChild(btn);
}})();"""
    return Response(content=js, media_type="application/javascript")
