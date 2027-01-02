-- Port a MikroTik uses for backup internet. NULL means failover is off.
ALTER TABLE public.routers ADD COLUMN IF NOT EXISTS wan2_interface text
  CHECK (wan2_interface IN ('ether2','ether3','ether4','ether5','sfp1','sfp-sfpplus1'));
