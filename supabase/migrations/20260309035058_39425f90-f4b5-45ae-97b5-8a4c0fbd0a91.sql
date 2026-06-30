
-- Function to get total deposit for a user
CREATE OR REPLACE FUNCTION public.get_user_total_deposit(_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(amount), 0)
  FROM public.transactions
  WHERE user_id = _user_id
    AND type IN ('deposit', 'admin_deposit')
    AND status = 'completed';
$$;

-- Function to get total spent for a user
CREATE OR REPLACE FUNCTION public.get_user_total_spent(_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(charge), 0)
  FROM public.orders
  WHERE user_id = _user_id
    AND status NOT IN ('cancelled', 'refunded');
$$;
