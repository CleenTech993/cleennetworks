REVOKE ALL ON public.portal_status_otp_challenges FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.portal_status_otp_challenges TO service_role;
ALTER TABLE public.portal_status_otp_challenges ENABLE ROW LEVEL SECURITY;