import secrets
from datetime import datetime
from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.config import get_settings
from app.db.session import Base
from app.db.types import EmbeddingVector
from app.models.auth import new_uuid, utcnow

_EMBED_DIM = get_settings().EMBEDDING_DIMENSION


def generate_public_key() -> str:
    return f"cb_{secrets.token_urlsafe(20)}"


class Chatbot(Base):
    __tablename__ = "chatbots"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(140), index=True, nullable=False)
    purpose: Mapped[str] = mapped_column(String(255), default="Customer Support", nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False)  # draft | published | paused
    public_key: Mapped[str] = mapped_column(String(64), unique=True, default=generate_public_key, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    total_conversations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_messages: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_by_user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    tenant = relationship("Tenant", back_populates="chatbots")
    settings = relationship("ChatbotSetting", back_populates="chatbot", uselist=False, cascade="all, delete-orphan")
    faqs = relationship("FAQ", back_populates="chatbot", cascade="all, delete-orphan")
    knowledge_sources = relationship("KnowledgeSource", back_populates="chatbot", cascade="all, delete-orphan")
    conversations = relationship("Conversation", back_populates="chatbot", cascade="all, delete-orphan")


class ChatbotSetting(Base):
    __tablename__ = "chatbot_settings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    chatbot_id: Mapped[str] = mapped_column(String(36), ForeignKey("chatbots.id", ondelete="CASCADE"), unique=True, nullable=False)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), index=True, nullable=False)
    bot_name: Mapped[str] = mapped_column(String(120), default="AI Assistant", nullable=False)
    welcome_message: Mapped[str] = mapped_column(
        Text,
        default="Hello! How can I help you today?",
        nullable=False,
    )
    fallback_message: Mapped[str] = mapped_column(
        Text,
        default="I'm sorry, I don't have verified information on that topic yet. Would you like me to connect you with our team?",
        nullable=False,
    )
    system_prompt: Mapped[str] = mapped_column(
        Text,
        default="You are a helpful, accurate customer support assistant. Answer strictly from the provided business knowledge base.",
        nullable=False,
    )
    personality: Mapped[str] = mapped_column(String(50), default="professional", nullable=False)
    language: Mapped[str] = mapped_column(String(32), default="en", nullable=False)
    primary_color: Mapped[str] = mapped_column(String(20), default="#4f46e5", nullable=False)
    secondary_color: Mapped[str] = mapped_column(String(20), default="#eef2ff", nullable=False)
    text_color: Mapped[str] = mapped_column(String(20), default="#0f172a", nullable=False)
    position: Mapped[str] = mapped_column(String(32), default="bottom-right", nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    launcher_text: Mapped[str] = mapped_column(String(80), default="Chat with us", nullable=False)
    show_citations: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    lead_capture_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    allowed_domains: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    temperature: Mapped[float] = mapped_column(Float, default=0.2, nullable=False)
    max_context_chunks: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    similarity_threshold: Mapped[float] = mapped_column(Float, default=0.25, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    chatbot = relationship("Chatbot", back_populates="settings")


class FAQ(Base):
    __tablename__ = "faqs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), index=True, nullable=False)
    chatbot_id: Mapped[str] = mapped_column(String(36), ForeignKey("chatbots.id", ondelete="CASCADE"), index=True, nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="General", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    priority: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(EmbeddingVector(_EMBED_DIM), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    chatbot = relationship("Chatbot", back_populates="faqs")
