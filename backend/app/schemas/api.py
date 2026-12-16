from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field


class TenantSummary(BaseModel):
    id: str
    name: str
    slug: str
    industry: str
    website_url: Optional[str] = None
    company_size: str
    country: str
    description: Optional[str] = None
    status: str
    role: str


class UserProfileOut(BaseModel):
    id: str
    firebase_uid: str
    email: str
    full_name: str
    avatar_url: Optional[str] = None
    email_verified: bool
    auth_provider: str
    is_super_admin: bool
    is_active: bool
    tenants: List[TenantSummary] = []


class SyncAuthRequest(BaseModel):
    full_name: Optional[str] = None


class OnboardingTenantCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    industry: str = Field(default="Technology", max_length=120)
    website_url: Optional[str] = Field(default=None, max_length=512)
    company_size: str = Field(default="1-10", max_length=50)
    country: str = Field(default="US", max_length=100)
    description: Optional[str] = None


class TenantUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=255)
    industry: Optional[str] = None
    website_url: Optional[str] = None
    company_size: Optional[str] = None
    country: Optional[str] = None
    description: Optional[str] = None


class ChatbotCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    purpose: str = Field(default="Customer Support", max_length=255)
    description: Optional[str] = None
    bot_name: Optional[str] = None
    welcome_message: Optional[str] = None
    fallback_message: Optional[str] = None
    system_prompt: Optional[str] = None
    personality: str = "professional"
    language: str = "en"
    primary_color: str = "#4f46e5"
    secondary_color: str = "#eef2ff"
    position: str = "bottom-right"
    launcher_text: str = "Chat with us"


class ChatbotUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=255)
    purpose: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class ChatbotSettingsUpdate(BaseModel):
    bot_name: Optional[str] = None
    welcome_message: Optional[str] = None
    fallback_message: Optional[str] = None
    system_prompt: Optional[str] = None
    personality: Optional[str] = None
    language: Optional[str] = None
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    text_color: Optional[str] = None
    position: Optional[str] = None
    avatar_url: Optional[str] = None
    launcher_text: Optional[str] = None
    show_citations: Optional[bool] = None
    lead_capture_enabled: Optional[bool] = None
    allowed_domains: Optional[List[str]] = None
    temperature: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    max_context_chunks: Optional[int] = Field(default=None, ge=1, le=12)
    similarity_threshold: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class FAQCreate(BaseModel):
    question: str = Field(min_length=3, max_length=2000)
    answer: str = Field(min_length=2, max_length=8000)
    category: str = Field(default="General", max_length=100)
    is_active: bool = True


class FAQUpdate(BaseModel):
    question: Optional[str] = Field(default=None, min_length=3, max_length=2000)
    answer: Optional[str] = Field(default=None, min_length=2, max_length=8000)
    category: Optional[str] = None
    is_active: Optional[bool] = None


class CrawlWebsiteRequest(BaseModel):
    url: str = Field(min_length=5, max_length=1024)
    title: Optional[str] = None
    max_pages: int = Field(default=5, ge=1, le=15)


class ManualKnowledgeRequest(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    content: str = Field(min_length=10, max_length=100000)


class ChatTurnRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    visitor_id: Optional[str] = None
    visitor_name: Optional[str] = None
    visitor_email: Optional[str] = None
    page_url: Optional[str] = None


class FeedbackCreate(BaseModel):
    chatbot_id: str
    conversation_id: str
    message_id: Optional[str] = None
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=1000)


class IntegrationCreate(BaseModel):
    chatbot_id: Optional[str] = None
    provider: str = Field(min_length=2, max_length=50)
    name: str = Field(min_length=2, max_length=120)
    config_json: dict[str, Any] = Field(default_factory=dict)
    is_enabled: bool = True


class IntegrationUpdate(BaseModel):
    name: Optional[str] = None
    config_json: Optional[dict[str, Any]] = None
    is_enabled: Optional[bool] = None


class SubscriptionUpgradeRequest(BaseModel):
    plan_code: str
    billing_cycle: str = "monthly"


class AdminTenantStatusUpdate(BaseModel):
    status: str = Field(pattern="^(active|suspended)$")


class AdminUserStatusUpdate(BaseModel):
    is_active: bool


class AdminPlanOverrideRequest(BaseModel):
    plan_code: str
