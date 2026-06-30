
-- Add order processing mode to services (auto = forward to provider API, manual = admin approves)
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS order_mode text NOT NULL DEFAULT 'auto';

-- Add order_mode setting globally
INSERT INTO public.site_settings (key, value) VALUES ('default_order_mode', 'auto')
ON CONFLICT (key) DO NOTHING;
