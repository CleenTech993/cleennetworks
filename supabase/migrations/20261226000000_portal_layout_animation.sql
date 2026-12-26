ALTER TABLE public.captive_portals
  ADD COLUMN IF NOT EXISTS layout text NOT NULL DEFAULT 'list',
  ADD COLUMN IF NOT EXISTS animation text NOT NULL DEFAULT 'none';
