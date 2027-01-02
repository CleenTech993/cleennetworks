-- Which internet link a MikroTik with failover is using right now.
ALTER TABLE public.routers ADD COLUMN IF NOT EXISTS wan_active text
  CHECK (wan_active IN ('main','backup'));
ALTER TABLE public.routers ADD COLUMN IF NOT EXISTS wan_changed_at timestamptz;
