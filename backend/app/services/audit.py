from typing import Optional
from fastapi import Request
from sqlalchemy.orm import Session

from app.models.platform import AuditLog


def record_audit_log(
    db: Session,
    *,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    tenant_id: Optional[str] = None,
    user_id: Optional[str] = None,
    details: Optional[dict] = None,
    request: Optional[Request] = None,
) -> AuditLog:
    ip_addr = None
    ua = None
    if request is not None:
        ip_addr = request.client.host if request.client else None
        ua = request.headers.get("user-agent")

    entry = AuditLog(
        tenant_id=tenant_id,
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        ip_address=ip_addr,
        user_agent=ua,
        details_json=details or {},
    )
    db.add(entry)
    return entry
