CREATE TABLE IF NOT EXISTS public.unifi_integrations (
  router_id uuid PRIMARY KEY REFERENCES public.routers(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  console_id text NOT NULL,
  site_id text NOT NULL,
  api_key_ciphertext text NOT NULL,
  device_macs text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.unifi_integrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unifi_integrations FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.unifi_integrations TO service_role;
