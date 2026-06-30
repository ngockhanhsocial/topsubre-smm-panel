
-- Ranks table
CREATE TABLE public.ranks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  min_deposit numeric NOT NULL DEFAULT 0,
  discount_percent numeric NOT NULL DEFAULT 0,
  icon text DEFAULT NULL,
  color text DEFAULT NULL,
  description text DEFAULT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ranks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage ranks" ON public.ranks FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anyone can view active ranks" ON public.ranks FOR SELECT TO authenticated USING (is_active = true);

-- Telegram fields on profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS telegram_chat_id text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS telegram_notifications boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS telegram_otp boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS telegram_balance_alert numeric DEFAULT 0;

-- Function to auto-assign rank based on total deposits
CREATE OR REPLACE FUNCTION public.get_user_rank(p_user_id uuid)
RETURNS TABLE(rank_name text, rank_icon text, rank_color text, rank_discount numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  total_deposit numeric;
BEGIN
  SELECT COALESCE(SUM(amount), 0) INTO total_deposit
  FROM public.transactions
  WHERE user_id = p_user_id AND type = 'deposit' AND status = 'completed';

  RETURN QUERY
  SELECT r.name, r.icon, r.color, r.discount_percent
  FROM public.ranks r
  WHERE r.is_active = true AND r.min_deposit <= total_deposit
  ORDER BY r.min_deposit DESC
  LIMIT 1;
END;
$$;
