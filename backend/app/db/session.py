from typing import Generator, Optional
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def _create_engine():
    settings = get_settings()
    url = settings.DATABASE_URL
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://") :]
    connect_args = {}
    if url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}
    return create_engine(
        url,
        pool_pre_ping=True,
        connect_args=connect_args,
    )


engine = _create_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def set_rls_tenant_context(db: Session, tenant_id: Optional[str]) -> None:
    """Bind current tenant UUID to PostgreSQL session config for Row-Level Security."""
    if db.bind and db.bind.dialect.name == "postgresql":
        val = str(tenant_id) if tenant_id else ""
        db.execute(text("SELECT set_config('app.current_tenant_id', :tid, true)"), {"tid": val})


def set_rls_admin_bypass(db: Session, is_admin: bool) -> None:
    """Set PostgreSQL RLS admin bypass flag for verified Super Admin requests only."""
    if db.bind and db.bind.dialect.name == "postgresql":
        db.execute(
            text("SELECT set_config('app.is_super_admin', :adm, true)"),
            {"adm": "true" if is_admin else "false"},
        )
