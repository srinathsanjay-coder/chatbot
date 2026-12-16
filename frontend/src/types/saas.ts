export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  industry: string;
  website_url?: string | null;
  company_size: string;
  country: string;
  description?: string | null;
  status: string;
  role: string;
}

export interface UserProfile {
  id: string;
  firebase_uid: string;
  email: string;
  full_name: string;
  avatar_url?: string | null;
  email_verified: boolean;
  auth_provider: string;
  is_super_admin: boolean;
  is_active: boolean;
  tenants: TenantSummary[];
}

export interface ChatbotSettings {
  bot_name: string;
  welcome_message: string;
  fallback_message: string;
  system_prompt: string;
  personality: string;
  language: string;
  primary_color: string;
  secondary_color: string;
  text_color: string;
  position: string;
  avatar_url?: string | null;
  launcher_text: string;
  show_citations: boolean;
  lead_capture_enabled: boolean;
  allowed_domains: string[];
  temperature: number;
  max_context_chunks: number;
  similarity_threshold: number;
}

export interface Chatbot {
  id: string;
  tenant_id: string;
  name: string;
  slug: string;
  purpose: string;
  description?: string | null;
  status: "draft" | "published" | "paused";
  public_key: string;
  is_active: boolean;
  total_conversations: number;
  total_messages: number;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
  settings: ChatbotSettings | null;
}

export interface FAQItem {
  id: string;
  chatbot_id: string;
  question: string;
  answer: string;
  category: string;
  is_active: boolean;
  created_at: string;
}

export interface KnowledgeSourceItem {
  id: string;
  chatbot_id: string;
  source_type: string;
  title: string;
  file_name?: string | null;
  file_size: number;
  source_url?: string | null;
  status: string;
  error_message?: string | null;
  chunk_count: number;
  character_count: number;
  created_at: string;
}

export interface PlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
  price_monthly_usd: number;
  price_yearly_usd: number;
  max_chatbots: number;
  max_messages_per_month: number;
  max_knowledge_sources: number;
  max_storage_mb: number;
  custom_branding: boolean;
  api_access: boolean;
}
