-- Also fail over when the main link is slow: average ping limit in ms. NULL means only when down.
ALTER TABLE public.routers ADD COLUMN IF NOT EXISTS wan_slow_ms int
  CHECK (wan_slow_ms IN (150, 250, 400));
