
-- Create platforms table
CREATE TABLE public.platforms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  icon text,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Admins can manage platforms" ON public.platforms FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can view active platforms" ON public.platforms FOR SELECT
  USING (is_active = true);

-- Add platform_id to categories
ALTER TABLE public.categories ADD COLUMN platform_id uuid REFERENCES public.platforms(id) ON DELETE SET NULL;

-- Add provider_id FK to services (reference api_providers)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'services_provider_id_fkey'
  ) THEN
    ALTER TABLE public.services ADD CONSTRAINT services_provider_id_fkey 
      FOREIGN KEY (provider_id) REFERENCES public.api_providers(id) ON DELETE SET NULL;
  END IF;
END $$;
