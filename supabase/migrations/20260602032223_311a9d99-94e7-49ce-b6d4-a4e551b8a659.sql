DROP VIEW IF EXISTS public.api_provider_public;

CREATE TABLE IF NOT EXISTS public.api_provider_public_names (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.api_provider_public_names TO anon;
GRANT SELECT ON public.api_provider_public_names TO authenticated;
GRANT ALL ON public.api_provider_public_names TO service_role;

ALTER TABLE public.api_provider_public_names ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'api_provider_public_names'
      AND policyname = 'Anyone can view active provider names'
  ) THEN
    CREATE POLICY "Anyone can view active provider names"
    ON public.api_provider_public_names
    FOR SELECT
    TO anon, authenticated
    USING (is_active = true);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.sync_api_provider_public_names()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.api_provider_public_names WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  INSERT INTO public.api_provider_public_names (id, name, is_active, updated_at)
  VALUES (NEW.id, NEW.name, NEW.is_active, now())
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    is_active = EXCLUDED.is_active,
    updated_at = now();

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_api_provider_public_names() FROM PUBLIC;

DROP TRIGGER IF EXISTS sync_api_provider_public_names_trigger ON public.api_providers;
CREATE TRIGGER sync_api_provider_public_names_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.api_providers
FOR EACH ROW
EXECUTE FUNCTION public.sync_api_provider_public_names();

INSERT INTO public.api_provider_public_names (id, name, is_active, updated_at)
SELECT id, name, is_active, now()
FROM public.api_providers
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  is_active = EXCLUDED.is_active,
  updated_at = now();