
-- Contact links table
CREATE TABLE public.contact_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  icon_url text DEFAULT '',
  title text NOT NULL,
  url text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage contact_links" ON public.contact_links FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anyone can view active contact_links" ON public.contact_links FOR SELECT USING (is_active = true);

-- FAQs table
CREATE TABLE public.faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  answer text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage faqs" ON public.faqs FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anyone can view active faqs" ON public.faqs FOR SELECT USING (is_active = true);

-- Support videos table
CREATE TABLE public.support_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  video_url text NOT NULL DEFAULT '',
  description text DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.support_videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage support_videos" ON public.support_videos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anyone can view active support_videos" ON public.support_videos FOR SELECT USING (is_active = true);
