
ALTER TABLE public.services 
  ADD COLUMN IF NOT EXISTS service_type text NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS cost_price numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS allow_dripfeed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS allow_refill boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS allow_cancel boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avg_completion_time integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rank_prices jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.services.service_type IS 'Type: default, package, custom_comments, custom_comments_package, mentions_hashtag';
COMMENT ON COLUMN public.services.cost_price IS 'Cost price (giá vốn) per 1000';
COMMENT ON COLUMN public.services.allow_dripfeed IS 'Whether dripfeed is allowed for this service';
COMMENT ON COLUMN public.services.allow_refill IS 'Whether refill/warranty is supported';
COMMENT ON COLUMN public.services.allow_cancel IS 'Whether user can cancel orders for this service';
COMMENT ON COLUMN public.services.avg_completion_time IS 'Average completion time in seconds per 1000 units';
COMMENT ON COLUMN public.services.rank_prices IS 'Custom prices per rank: {"rank_id": price_per_1000}';
