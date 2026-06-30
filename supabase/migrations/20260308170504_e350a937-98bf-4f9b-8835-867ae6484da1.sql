
-- Table for API IP whitelist
CREATE TABLE public.api_ip_whitelist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  ip_address text NOT NULL,
  description text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.api_ip_whitelist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own whitelist" ON public.api_ip_whitelist
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all whitelist" ON public.api_ip_whitelist
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Loyalty points table
CREATE TABLE public.loyalty_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  points integer NOT NULL DEFAULT 0,
  type text NOT NULL DEFAULT 'earn',
  description text DEFAULT '',
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.loyalty_points ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own points" ON public.loyalty_points
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all points" ON public.loyalty_points
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Add total_points to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS total_points integer NOT NULL DEFAULT 0;

-- Function to earn points on order completion
CREATE OR REPLACE FUNCTION public.earn_loyalty_points()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  points_earned integer;
  points_rate numeric;
BEGIN
  -- Only trigger when status changes to 'completed'
  IF NEW.status = 'completed' AND (OLD.status IS DISTINCT FROM 'completed') THEN
    -- Get points rate from settings (points per 1000 VND spent)
    SELECT COALESCE(NULLIF(value, ''), '1')::numeric INTO points_rate
    FROM public.site_settings WHERE key = 'loyalty_points_rate';
    
    IF points_rate IS NULL THEN points_rate := 1; END IF;
    
    -- Calculate points: charge / 1000 * rate
    points_earned := GREATEST(1, FLOOR(NEW.charge / 1000 * points_rate));
    
    -- Insert loyalty record
    INSERT INTO public.loyalty_points (user_id, points, type, description, order_id)
    VALUES (NEW.user_id, points_earned, 'earn', 
            'Tích điểm đơn hàng #' || LEFT(NEW.id::text, 8), NEW.id);
    
    -- Update profile total
    UPDATE public.profiles SET total_points = total_points + points_earned
    WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger
CREATE TRIGGER on_order_complete_earn_points
  AFTER UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.earn_loyalty_points();
