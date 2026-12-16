-- PostgreSQL Row-Level Security (RLS) policies for strict multi-tenant isolation.
-- Applied in PostgreSQL production deployments after table creation.

DO $$
DECLARE
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'tenant_members',
        'chatbots',
        'chatbot_settings',
        'faqs',
        'knowledge_sources',
        'knowledge_chunks',
        'conversations',
        'messages',
        'feedback',
        'subscriptions',
        'payments',
        'usage_records',
        'integrations'
    ]
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
        EXECUTE format(
            'CREATE POLICY tenant_isolation_policy ON %I USING (
                current_setting(''app.is_super_admin'', true) = ''true''
                OR tenant_id = current_setting(''app.current_tenant_id'', true)
            ) WITH CHECK (
                current_setting(''app.is_super_admin'', true) = ''true''
                OR tenant_id = current_setting(''app.current_tenant_id'', true)
            );',
            tbl
        );
    END LOOP;
END $$;
