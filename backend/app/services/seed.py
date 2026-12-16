from sqlalchemy.orm import Session

from app.models.billing import Plan


DEFAULT_PLANS = [
    {
        "code": "free",
        "name": "Starter Free",
        "description": "Get started with your first AI chatbot and core knowledge ingestion.",
        "price_monthly_usd": 0.0,
        "price_yearly_usd": 0.0,
        "max_chatbots": 1,
        "max_messages_per_month": 500,
        "max_knowledge_sources": 10,
        "max_storage_mb": 25,
        "custom_branding": False,
        "api_access": False,
    },
    {
        "code": "starter",
        "name": "Growth Starter",
        "description": "For growing businesses automating customer support across web & docs.",
        "price_monthly_usd": 29.0,
        "price_yearly_usd": 290.0,
        "max_chatbots": 3,
        "max_messages_per_month": 5000,
        "max_knowledge_sources": 50,
        "max_storage_mb": 250,
        "custom_branding": True,
        "api_access": False,
    },
    {
        "code": "pro",
        "name": "Business Pro",
        "description": "Multiple AI assistants, website crawling, integrations, and deep analytics.",
        "price_monthly_usd": 79.0,
        "price_yearly_usd": 790.0,
        "max_chatbots": 10,
        "max_messages_per_month": 25000,
        "max_knowledge_sources": 250,
        "max_storage_mb": 1024,
        "custom_branding": True,
        "api_access": True,
    },
    {
        "code": "enterprise",
        "name": "Enterprise Scale",
        "description": "High-volume multi-bot deployments, dedicated limits, and priority SLA.",
        "price_monthly_usd": 249.0,
        "price_yearly_usd": 2490.0,
        "max_chatbots": 100,
        "max_messages_per_month": 250000,
        "max_knowledge_sources": 2500,
        "max_storage_mb": 10240,
        "custom_branding": True,
        "api_access": True,
    },
]


def seed_default_plans(db: Session) -> None:
    existing_codes = {p.code for p in db.query(Plan.code).all()}
    added = False
    for plan_data in DEFAULT_PLANS:
        if plan_data["code"] not in existing_codes:
            db.add(Plan(**plan_data))
            added = True
    if added:
        db.commit()
