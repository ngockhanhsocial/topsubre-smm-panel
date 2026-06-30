
-- Add advanced sync settings to api_providers
ALTER TABLE public.api_providers 
  ADD COLUMN IF NOT EXISTS auto_sync_services boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS auto_sync_prices boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS auto_sync_names boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS filter_html boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS currency_rate numeric NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS pricing_mode text NOT NULL DEFAULT 'per_1000',
  ADD COLUMN IF NOT EXISTS markup_retail numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS markup_collaborator numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS markup_agent numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS markup_distributor numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS order_sync_limit integer NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS api_type text NOT NULL DEFAULT 'smmpanel2';
