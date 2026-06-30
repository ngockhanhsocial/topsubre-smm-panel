DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND roles::text = '{public}'
      AND (
        COALESCE(qual, '') ILIKE '%has_role%'
        OR COALESCE(with_check, '') ILIKE '%has_role%'
      )
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated', pol.policyname, pol.tablename);
  END LOOP;
END $$;