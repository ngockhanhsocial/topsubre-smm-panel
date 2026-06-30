REVOKE INSERT, UPDATE, DELETE ON public.api_provider_public_names FROM authenticated;
GRANT SELECT ON public.api_provider_public_names TO authenticated;
GRANT SELECT ON public.api_provider_public_names TO anon;
GRANT ALL ON public.api_provider_public_names TO service_role;