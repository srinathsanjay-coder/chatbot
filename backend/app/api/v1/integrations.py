from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.v1.chatbots import get_tenant_chatbot_or_404
from app.core.deps import TenantContext, get_current_tenant_context
from app.db.session import get_db
from app.models.platform import Integration
from app.schemas.api import IntegrationCreate, IntegrationUpdate
from app.services.audit import record_audit_log

router = APIRouter(prefix="/integrations", tags=["integrations"])

_SECRET_KEYS = {"api_key", "secret", "token", "signing_secret", "bearer_token"}


def _mask_config(cfg: dict) -> dict:
    masked = {}
    for k, v in (cfg or {}).items():
        if k.lower() in _SECRET_KEYS and isinstance(v, str) and len(v) > 6:
            masked[k] = f"{v[:3]}***{v[-3:]}"
        else:
            masked[k] = v
    return masked


def _serialize(item: Integration) -> dict:
    return {
        "id": item.id,
        "chatbot_id": item.chatbot_id,
        "provider": item.provider,
        "name": item.name,
        "config_json": _mask_config(item.config_json),
        "is_enabled": item.is_enabled,
        "last_triggered_at": item.last_triggered_at,
        "created_at": item.created_at,
    }


@router.get("")
def list_integrations(
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Integration)
        .filter(Integration.tenant_id == ctx.tenant.id)
        .order_by(Integration.created_at.desc())
        .all()
    )
    return [_serialize(r) for r in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_integration(
    payload: IntegrationCreate,
    request: Request,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    if payload.chatbot_id:
        get_tenant_chatbot_or_404(db, ctx.tenant.id, payload.chatbot_id)

    item = Integration(
        tenant_id=ctx.tenant.id,
        chatbot_id=payload.chatbot_id,
        provider=payload.provider.lower().strip(),
        name=payload.name.strip(),
        config_json=payload.config_json,
        is_enabled=payload.is_enabled,
    )
    db.add(item)
    db.flush()
    record_audit_log(
        db,
        action="integration.created",
        resource_type="integration",
        resource_id=item.id,
        tenant_id=ctx.tenant.id,
        user_id=ctx.user.id,
        details={"provider": item.provider, "name": item.name},
        request=request,
    )
    db.commit()
    db.refresh(item)
    return _serialize(item)


@router.patch("/{integration_id}")
def update_integration(
    integration_id: str,
    payload: IntegrationUpdate,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    item = (
        db.query(Integration)
        .filter(Integration.id == integration_id, Integration.tenant_id == ctx.tenant.id)
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Integration not found.")

    if payload.name is not None:
        item.name = payload.name.strip()
    if payload.config_json is not None:
        item.config_json = {**(item.config_json or {}), **payload.config_json}
    if payload.is_enabled is not None:
        item.is_enabled = payload.is_enabled

    db.commit()
    db.refresh(item)
    return _serialize(item)


@router.delete("/{integration_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_integration(
    integration_id: str,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    item = (
        db.query(Integration)
        .filter(Integration.id == integration_id, Integration.tenant_id == ctx.tenant.id)
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Integration not found.")
    db.delete(item)
    db.commit()
