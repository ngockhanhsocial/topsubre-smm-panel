
-- Child site users (separate auth system)
CREATE TABLE public.child_site_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_site_id uuid NOT NULL REFERENCES public.child_sites(id) ON DELETE CASCADE,
  username text NOT NULL,
  email text NOT NULL,
  password_hash text NOT NULL,
  full_name text DEFAULT '',
  phone text DEFAULT '',
  balance numeric NOT NULL DEFAULT 0,
  is_banned boolean NOT NULL DEFAULT false,
  telegram_chat_id text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(child_site_id, username),
  UNIQUE(child_site_id, email)
);

-- Child site settings (per-panel configuration)
CREATE TABLE public.child_site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_site_id uuid NOT NULL REFERENCES public.child_sites(id) ON DELETE CASCADE UNIQUE,
  site_name text DEFAULT '',
  site_description text DEFAULT '',
  announcement_html text DEFAULT '',
  show_announcement boolean DEFAULT false,
  bank_accounts jsonb DEFAULT '[]'::jsonb,
  auto_deposit_enabled boolean DEFAULT false,
  deposit_syntax text DEFAULT 'NAP {username}',
  telegram_bot_token text DEFAULT '',
  welcome_message text DEFAULT 'Chào mừng bạn đến với hệ thống!',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Child site transactions
CREATE TABLE public.child_site_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_site_id uuid NOT NULL REFERENCES public.child_sites(id) ON DELETE CASCADE,
  child_user_id uuid NOT NULL REFERENCES public.child_site_users(id) ON DELETE CASCADE,
  amount numeric NOT NULL DEFAULT 0,
  balance_before numeric NOT NULL DEFAULT 0,
  balance_after numeric NOT NULL DEFAULT 0,
  type text NOT NULL DEFAULT 'deposit',
  description text DEFAULT '',
  status text NOT NULL DEFAULT 'completed',
  payment_method text DEFAULT '',
  admin_note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Service visibility & price overrides per child site
CREATE TABLE public.child_site_service_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_site_id uuid NOT NULL REFERENCES public.child_sites(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  is_visible boolean NOT NULL DEFAULT true,
  custom_price numeric DEFAULT NULL,
  custom_markup numeric DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(child_site_id, service_id)
);

-- Add child_user_id to existing child_site_orders
ALTER TABLE public.child_site_orders ADD COLUMN IF NOT EXISTS child_user_id uuid REFERENCES public.child_site_users(id) ON DELETE SET NULL;

-- Enable RLS
ALTER TABLE public.child_site_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_site_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_site_service_config ENABLE ROW LEVEL SECURITY;

-- Admin policies
CREATE POLICY "Admins can manage child_site_users" ON public.child_site_users FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage child_site_settings" ON public.child_site_settings FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage child_site_transactions" ON public.child_site_transactions FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage child_site_service_config" ON public.child_site_service_config FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Owner policies (child site owners can manage their own site data)
CREATE POLICY "Owners can manage own site users" ON public.child_site_users FOR ALL USING (
  EXISTS (SELECT 1 FROM public.child_sites cs WHERE cs.id = child_site_id AND cs.user_id = auth.uid())
);
CREATE POLICY "Owners can manage own site settings" ON public.child_site_settings FOR ALL USING (
  EXISTS (SELECT 1 FROM public.child_sites cs WHERE cs.id = child_site_id AND cs.user_id = auth.uid())
);
CREATE POLICY "Owners can manage own site transactions" ON public.child_site_transactions FOR ALL USING (
  EXISTS (SELECT 1 FROM public.child_sites cs WHERE cs.id = child_site_id AND cs.user_id = auth.uid())
);
CREATE POLICY "Owners can manage own service config" ON public.child_site_service_config FOR ALL USING (
  EXISTS (SELECT 1 FROM public.child_sites cs WHERE cs.id = child_site_id AND cs.user_id = auth.uid())
);

-- Enable pgcrypto for password hashing in edge functions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Updated_at trigger for new tables
CREATE TRIGGER update_child_site_users_updated_at BEFORE UPDATE ON public.child_site_users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_child_site_settings_updated_at BEFORE UPDATE ON public.child_site_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_child_site_service_config_updated_at BEFORE UPDATE ON public.child_site_service_config FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
