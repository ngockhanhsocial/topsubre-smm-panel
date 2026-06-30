CREATE OR REPLACE VIEW public.api_provider_public
WITH (security_invoker = on) AS
SELECT id, name, is_active
FROM public.api_providers
WHERE is_active = true;

GRANT SELECT ON public.api_provider_public TO anon;
GRANT SELECT ON public.api_provider_public TO authenticated;
GRANT ALL ON public.api_provider_public TO service_role;