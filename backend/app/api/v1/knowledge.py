from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.api.v1.chatbots import get_tenant_chatbot_or_404
from app.core.deps import TenantContext, get_current_tenant_context
from app.core.security import validate_upload_file
from app.db.session import get_db
from app.models.billing import Plan, Subscription
from app.models.chatbot import FAQ
from app.models.knowledge import KnowledgeChunk, KnowledgeSource
from app.schemas.api import CrawlWebsiteRequest, FAQCreate, FAQUpdate, ManualKnowledgeRequest
from app.services.ai_engine import embed_texts, record_ai_usage
from app.services.audit import record_audit_log
from app.services.knowledge_processor import crawl_website, chunk_text, estimate_tokens, extract_text_from_bytes
from app.services.storage import storage_service

router = APIRouter(prefix="/chatbots/{chatbot_id}", tags=["knowledge"])


def _check_source_limit(db: Session, tenant_id: str) -> None:
    sub = db.query(Subscription).filter(Subscription.tenant_id == tenant_id).first()
    if sub:
        plan = db.query(Plan).filter(Plan.id == sub.plan_id).first()
        if plan:
            count = db.query(KnowledgeSource).filter(KnowledgeSource.tenant_id == tenant_id).count()
            if count >= plan.max_knowledge_sources:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Your {plan.name} plan allows up to {plan.max_knowledge_sources} knowledge sources.",
                )


async def _store_chunks(
    db: Session,
    *,
    tenant_id: str,
    chatbot_id: str,
    source: KnowledgeSource,
    text_content: str,
    metadata: dict,
) -> None:
    chunks = chunk_text(text_content)
    if not chunks:
        source.status = "failed"
        source.error_message = "No readable text could be extracted."
        return

    vectors, embed_tokens = await embed_texts(chunks)
    for idx, chunk_str in enumerate(chunks):
        vec = vectors[idx] if idx < len(vectors) else None
        db.add(
            KnowledgeChunk(
                tenant_id=tenant_id,
                chatbot_id=chatbot_id,
                source_id=source.id,
                chunk_index=idx,
                content=chunk_str,
                token_count=estimate_tokens(chunk_str),
                metadata_json=metadata,
                embedding=vec,
            )
        )

    source.chunk_count = len(chunks)
    source.character_count = len(text_content)
    source.status = "ready"
    source.last_synced_at = datetime.now(timezone.utc)
    if embed_tokens:
        record_ai_usage(
            db,
            tenant_id=tenant_id,
            chatbot_id=chatbot_id,
            tokens=embed_tokens,
            cost_usd=embed_tokens * 0.00000002,
            metric_type="embedding_tokens",
        )


# --- FAQs ---

@router.get("/faqs")
def list_faqs(
    chatbot_id: str,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    rows = (
        db.query(FAQ)
        .filter(FAQ.chatbot_id == chatbot_id, FAQ.tenant_id == ctx.tenant.id)
        .order_by(FAQ.created_at.desc())
        .all()
    )
    return [
        {
            "id": f.id,
            "chatbot_id": f.chatbot_id,
            "question": f.question,
            "answer": f.answer,
            "category": f.category,
            "is_active": f.is_active,
            "created_at": f.created_at,
            "updated_at": f.updated_at,
        }
        for f in rows
    ]


@router.post("/faqs", status_code=status.HTTP_201_CREATED)
async def create_faq(
    chatbot_id: str,
    payload: FAQCreate,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    combined = f"{payload.question.strip()}\n{payload.answer.strip()}"
    vectors, tokens = await embed_texts([combined])
    faq = FAQ(
        tenant_id=ctx.tenant.id,
        chatbot_id=chatbot_id,
        question=payload.question.strip(),
        answer=payload.answer.strip(),
        category=payload.category.strip(),
        is_active=payload.is_active,
        embedding=vectors[0] if vectors else None,
    )
    db.add(faq)
    if tokens:
        record_ai_usage(
            db,
            tenant_id=ctx.tenant.id,
            chatbot_id=chatbot_id,
            tokens=tokens,
            cost_usd=tokens * 0.00000002,
            metric_type="embedding_tokens",
        )
    db.commit()
    db.refresh(faq)
    return {
        "id": faq.id,
        "chatbot_id": faq.chatbot_id,
        "question": faq.question,
        "answer": faq.answer,
        "category": faq.category,
        "is_active": faq.is_active,
        "created_at": faq.created_at,
    }


@router.patch("/faqs/{faq_id}")
async def update_faq(
    chatbot_id: str,
    faq_id: str,
    payload: FAQUpdate,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    faq = (
        db.query(FAQ)
        .filter(FAQ.id == faq_id, FAQ.chatbot_id == chatbot_id, FAQ.tenant_id == ctx.tenant.id)
        .first()
    )
    if faq is None:
        raise HTTPException(status_code=404, detail="FAQ not found.")

    re_embed = False
    if payload.question is not None:
        faq.question = payload.question.strip()
        re_embed = True
    if payload.answer is not None:
        faq.answer = payload.answer.strip()
        re_embed = True
    if payload.category is not None:
        faq.category = payload.category.strip()
    if payload.is_active is not None:
        faq.is_active = payload.is_active

    if re_embed:
        vectors, _ = await embed_texts([f"{faq.question}\n{faq.answer}"])
        faq.embedding = vectors[0] if vectors else None

    db.commit()
    db.refresh(faq)
    return {
        "id": faq.id,
        "chatbot_id": faq.chatbot_id,
        "question": faq.question,
        "answer": faq.answer,
        "category": faq.category,
        "is_active": faq.is_active,
        "updated_at": faq.updated_at,
    }


@router.delete("/faqs/{faq_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_faq(
    chatbot_id: str,
    faq_id: str,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    faq = (
        db.query(FAQ)
        .filter(FAQ.id == faq_id, FAQ.chatbot_id == chatbot_id, FAQ.tenant_id == ctx.tenant.id)
        .first()
    )
    if faq is None:
        raise HTTPException(status_code=404, detail="FAQ not found.")
    db.delete(faq)
    db.commit()


# --- Knowledge Sources ---

@router.get("/knowledge")
def list_knowledge_sources(
    chatbot_id: str,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    sources = (
        db.query(KnowledgeSource)
        .filter(KnowledgeSource.chatbot_id == chatbot_id, KnowledgeSource.tenant_id == ctx.tenant.id)
        .order_by(KnowledgeSource.created_at.desc())
        .all()
    )
    return [
        {
            "id": s.id,
            "chatbot_id": s.chatbot_id,
            "source_type": s.source_type,
            "title": s.title,
            "file_name": s.file_name,
            "file_size": s.file_size,
            "source_url": s.source_url,
            "status": s.status,
            "error_message": s.error_message,
            "chunk_count": s.chunk_count,
            "character_count": s.character_count,
            "last_synced_at": s.last_synced_at,
            "created_at": s.created_at,
        }
        for s in sources
    ]


@router.post("/knowledge/upload", status_code=status.HTTP_201_CREATED)
async def upload_knowledge_document(
    chatbot_id: str,
    request: Request,
    file: UploadFile = File(...),
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    _check_source_limit(db, ctx.tenant.id)

    raw_bytes = await file.read()
    source_type, mime_type = validate_upload_file(file.filename or "", raw_bytes)

    storage_path = storage_service.save_bytes(
        tenant_id=ctx.tenant.id,
        chatbot_id=chatbot_id,
        filename=file.filename or f"document.{source_type}",
        data=raw_bytes,
        content_type=mime_type,
    )

    source = KnowledgeSource(
        tenant_id=ctx.tenant.id,
        chatbot_id=chatbot_id,
        source_type=source_type,
        title=file.filename or f"Document ({source_type.upper()})",
        file_name=file.filename,
        file_size=len(raw_bytes),
        mime_type=mime_type,
        storage_path=storage_path,
        status="processing",
    )
    db.add(source)
    db.flush()

    try:
        extracted = extract_text_from_bytes(source_type, raw_bytes)
        await _store_chunks(
            db,
            tenant_id=ctx.tenant.id,
            chatbot_id=chatbot_id,
            source=source,
            text_content=extracted,
            metadata={"file_name": file.filename, "source_type": source_type},
        )
    except Exception as exc:
        source.status = "failed"
        source.error_message = str(exc)[:500]

    record_audit_log(
        db,
        action="knowledge.document_uploaded",
        resource_type="knowledge_source",
        resource_id=source.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        details={"file_name": file.filename, "status": source.status, "chunks": source.chunk_count},
        request=request,
    )
    db.commit()
    db.refresh(source)

    return {
        "id": source.id,
        "title": source.title,
        "source_type": source.source_type,
        "status": source.status,
        "chunk_count": source.chunk_count,
        "character_count": source.character_count,
        "error_message": source.error_message,
        "created_at": source.created_at,
    }


@router.post("/knowledge/crawl", status_code=status.HTTP_201_CREATED)
async def crawl_website_knowledge(
    chatbot_id: str,
    payload: CrawlWebsiteRequest,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    _check_source_limit(db, ctx.tenant.id)

    pages = await crawl_website(payload.url, max_pages=payload.max_pages)
    if not pages:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not extract readable text from the provided website URL.",
        )

    combined_text = "\n\n".join(f"Page: {title} ({u})\n{txt}" for u, title, txt in pages)
    first_title = payload.title or pages[0][1] or payload.url

    source = KnowledgeSource(
        tenant_id=ctx.tenant.id,
        chatbot_id=chatbot_id,
        source_type="website",
        title=first_title[:255],
        source_url=payload.url,
        status="processing",
    )
    db.add(source)
    db.flush()

    await _store_chunks(
        db,
        tenant_id=ctx.tenant.id,
        chatbot_id=chatbot_id,
        source=source,
        text_content=combined_text,
        metadata={"source_url": payload.url, "pages_crawled": len(pages)},
    )

    record_audit_log(
        db,
        action="knowledge.website_crawled",
        resource_type="knowledge_source",
        resource_id=source.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        details={"url": payload.url, "pages_crawled": len(pages), "chunks": source.chunk_count},
        request=request,
    )
    db.commit()
    db.refresh(source)

    return {
        "id": source.id,
        "title": source.title,
        "source_type": source.source_type,
        "source_url": source.source_url,
        "pages_crawled": len(pages),
        "status": source.status,
        "chunk_count": source.chunk_count,
        "character_count": source.character_count,
        "created_at": source.created_at,
    }


@router.post("/knowledge/manual", status_code=status.HTTP_201_CREATED)
async def add_manual_knowledge(
    chatbot_id: str,
    payload: ManualKnowledgeRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    get_tenant_chatbot_or_404(db, ctx.tenant.id, chatbot_id)
    _check_source_limit(db, ctx.tenant.id)

    source = KnowledgeSource(
        tenant_id=ctx.tenant.id,
        chatbot_id=chatbot_id,
        source_type="manual",
        title=payload.title.strip(),
        status="processing",
    )
    db.add(source)
    db.flush()

    await _store_chunks(
        db,
        tenant_id=ctx.tenant.id,
        chatbot_id=chatbot_id,
        source=source,
        text_content=payload.content,
        metadata={"source_type": "manual"},
    )
    db.commit()
    db.refresh(source)

    return {
        "id": source.id,
        "title": source.title,
        "source_type": source.source_type,
        "status": source.status,
        "chunk_count": source.chunk_count,
        "character_count": source.character_count,
        "created_at": source.created_at,
    }


@router.delete("/knowledge/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_knowledge_source(
    chatbot_id: str,
    source_id: str,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    source = (
        db.query(KnowledgeSource)
        .filter(
            KnowledgeSource.id == source_id,
            KnowledgeSource.chatbot_id == chatbot_id,
            KnowledgeSource.tenant_id == ctx.tenant.id,
        )
        .first()
    )
    if source is None:
        raise HTTPException(status_code=404, detail="Knowledge source not found.")

    storage_service.delete_object(source.storage_path)
    db.delete(source)
    db.commit()
