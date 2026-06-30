
-- Child sites / Reseller panel table
CREATE TABLE public.child_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  domain text NOT NULL,
  admin_username text NOT NULL,
  admin_email text NOT NULL,
  contact_zalo text DEFAULT '',
  api_token text NOT NULL DEFAULT ('cst_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  status text NOT NULL DEFAULT 'pending',
  nameservers text DEFAULT '',
  admin_note text DEFAULT '',
  markup_percent numeric NOT NULL DEFAULT 10,
  auto_bank boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(domain)
);

-- Enable RLS
ALTER TABLE public.child_sites ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view own child_sites" ON public.child_sites
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own child_sites" ON public.child_sites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own child_sites" ON public.child_sites
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own child_sites" ON public.child_sites
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all child_sites" ON public.child_sites
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Updated_at trigger
CREATE TRIGGER update_child_sites_updated_at
  BEFORE UPDATE ON public.child_sites
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Child site orders tracking
CREATE TABLE public.child_site_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_site_id uuid NOT NULL REFERENCES public.child_sites(id) ON DELETE CASCADE,
  parent_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  external_order_id text DEFAULT '',
  link text NOT NULL DEFAULT '',
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  quantity integer NOT NULL DEFAULT 0,
  charge numeric NOT NULL DEFAULT 0,
  child_charge numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.child_site_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own child_site_orders" ON public.child_site_orders
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.child_sites cs WHERE cs.id = child_site_id AND cs.user_id = auth.uid())
  );

CREATE POLICY "Admins can manage all child_site_orders" ON public.child_site_orders
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_child_site_orders_updated_at
  BEFORE UPDATE ON public.child_site_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
