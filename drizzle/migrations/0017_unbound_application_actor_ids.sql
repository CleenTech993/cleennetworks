ALTER TABLE public.tenant_operating_costs
  DROP CONSTRAINT IF EXISTS tenant_operating_costs_created_by_fkey;

ALTER TABLE public.tenant_api_keys
  DROP CONSTRAINT IF EXISTS tenant_api_keys_created_by_fkey;

ALTER TABLE public.tenant_integrations
  DROP CONSTRAINT IF EXISTS tenant_integrations_created_by_fkey;

ALTER TABLE public.tenant_automation_rules
  DROP CONSTRAINT IF EXISTS tenant_automation_rules_created_by_fkey;

ALTER TABLE public.tenant_marketplace_listings
  DROP CONSTRAINT IF EXISTS tenant_marketplace_listings_created_by_fkey;

ALTER TABLE public.tenant_marketplace_requests
  DROP CONSTRAINT IF EXISTS tenant_marketplace_requests_created_by_fkey;

ALTER TABLE public.staff_internet_grants
  DROP CONSTRAINT IF EXISTS staff_internet_grants_staff_user_id_fkey,
  DROP CONSTRAINT IF EXISTS staff_internet_grants_granted_by_fkey;