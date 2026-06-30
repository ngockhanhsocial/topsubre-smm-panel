
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS drip_feed boolean DEFAULT false;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS drip_feed_runs integer DEFAULT 1;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS drip_feed_interval integer DEFAULT 60;
