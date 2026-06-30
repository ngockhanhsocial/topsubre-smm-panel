
-- Add markup percentage to api_providers
ALTER TABLE public.api_providers ADD COLUMN IF NOT EXISTS markup_percent numeric NOT NULL DEFAULT 0;

-- Add currency_rate (e.g. 1 USD = 25000 VND) and pricing_mode to site_settings
INSERT INTO public.site_settings (key, value) VALUES 
  ('provider_currency', 'USD'),
  ('local_currency', 'VND'),
  ('currency_rate', '25000'),
  ('pricing_mode', 'per_1000')
ON CONFLICT (key) DO NOTHING;
