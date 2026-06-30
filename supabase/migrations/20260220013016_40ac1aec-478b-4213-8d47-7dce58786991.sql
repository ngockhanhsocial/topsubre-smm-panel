
-- Bảng lưu tài khoản ngân hàng admin cấu hình
CREATE TABLE public.bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_code text NOT NULL,
  bank_name text NOT NULL,
  account_number text NOT NULL,
  account_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage bank_accounts"
ON public.bank_accounts FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view active bank_accounts"
ON public.bank_accounts FOR SELECT
USING (is_active = true);

-- Bảng site_settings key-value
CREATE TABLE public.site_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage site_settings"
ON public.site_settings FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can read site_settings"
ON public.site_settings FOR SELECT
USING (true);

-- Insert default settings
INSERT INTO public.site_settings (key, value) VALUES
  ('deposit_syntax', 'NAP {username}'),
  ('deposit_random_bank', 'false'),
  ('site_name', 'SMM Panel VN'),
  ('currency', 'VND');
