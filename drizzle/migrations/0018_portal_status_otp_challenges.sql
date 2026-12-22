CREATE TABLE IF NOT EXISTS public.portal_status_otp_challenges (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  phone text NOT NULL CHECK (phone ~ '^254[17][0-9]{8}$'),
  code_hash text NOT NULL,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, phone)
);
GRANT ALL ON public.portal_status_otp_challenges TO service_role;
ALTER TABLE public.portal_status_otp_challenges ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS portal_status_otp_challenges_expiry_idx
  ON public.portal_status_otp_challenges (expires_at);