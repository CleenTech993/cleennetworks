-- Who the session belonged to, captured when it starts so history stays correct later.
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS package_name text;
CREATE INDEX IF NOT EXISTS sessions_router_open_idx
  ON public.sessions (router_id) WHERE status = 'active';
