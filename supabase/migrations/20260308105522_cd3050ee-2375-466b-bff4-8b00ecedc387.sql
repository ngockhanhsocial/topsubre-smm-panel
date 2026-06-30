
CREATE TABLE public.web_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content text NOT NULL DEFAULT '',
  image_url text DEFAULT '',
  is_pinned boolean NOT NULL DEFAULT false,
  is_visible boolean NOT NULL DEFAULT true,
  show_popup boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.web_announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage web_announcements" ON public.web_announcements
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view visible web_announcements" ON public.web_announcements
  FOR SELECT TO authenticated USING (is_visible = true);
