DO $$
BEGIN
  IF to_regclass('public.platforms') IS NOT NULL THEN
    GRANT SELECT ON public.platforms TO anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.platforms TO authenticated;
    GRANT ALL ON public.platforms TO service_role;
  END IF;

  IF to_regclass('public.services') IS NOT NULL THEN
    GRANT SELECT ON public.services TO anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
    GRANT ALL ON public.services TO service_role;
  END IF;

  IF to_regclass('public.service_servers') IS NOT NULL THEN
    GRANT SELECT ON public.service_servers TO anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_servers TO authenticated;
    GRANT ALL ON public.service_servers TO service_role;
  END IF;

  IF to_regclass('public.api_providers') IS NOT NULL THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_providers TO authenticated;
    GRANT ALL ON public.api_providers TO service_role;
  END IF;

  IF to_regclass('public.orders') IS NOT NULL THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
    GRANT ALL ON public.orders TO service_role;
  END IF;
END $$;