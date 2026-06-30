
-- Landing pages for SEO service pages
CREATE TABLE public.landing_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  meta_title text DEFAULT '',
  meta_description text DEFAULT '',
  hero_title text DEFAULT '',
  hero_description text DEFAULT '',
  content text DEFAULT '',
  featured_image text DEFAULT '',
  platform_id uuid REFERENCES public.platforms(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.landing_pages ENABLE ROW LEVEL SECURITY;

-- Admins full access
CREATE POLICY "Admins can manage landing_pages" ON public.landing_pages
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Public can view active pages
CREATE POLICY "Anyone can view active landing_pages" ON public.landing_pages
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (is_active = true);

-- Auto update updated_at
CREATE TRIGGER update_landing_pages_updated_at
  BEFORE UPDATE ON public.landing_pages
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
