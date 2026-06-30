-- Security hardening batch

-- 1. Cost price column-level revoke (block both anon and authenticated)
REVOKE SELECT (cost_price) ON public.services FROM anon, authenticated;
REVOKE SELECT (cost_price) ON public.service_servers FROM anon, authenticated;

-- Admin/manager-only RPCs to fetch cost prices
CREATE OR REPLACE FUNCTION public.admin_get_services_cost()
RETURNS TABLE(id uuid, cost_price numeric)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.cost_price FROM public.services s
  WHERE public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'manager'::app_role);
$$;

CREATE OR REPLACE FUNCTION public.admin_get_service_servers_cost()
RETURNS TABLE(id uuid, cost_price numeric)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT ss.id, ss.cost_price FROM public.service_servers ss
  WHERE public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'manager'::app_role);
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_services_cost() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_service_servers_cost() TO authenticated;

-- 2. child_site_users password_hash revoke from non-service roles
REVOKE SELECT (password_hash) ON public.child_site_users FROM anon, authenticated;

-- 3. child_sites: prevent owners from rewriting their api_token via direct UPDATE
REVOKE UPDATE (api_token) ON public.child_sites FROM anon, authenticated;

-- 4. Balance non-negative CHECK constraint
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS balance_non_negative;
ALTER TABLE public.profiles
  ADD CONSTRAINT balance_non_negative CHECK (balance >= 0);

-- 5. Atomic balance deduction RPC (prevents TOCTOU race condition)
CREATE OR REPLACE FUNCTION public.deduct_balance(p_user_id uuid, p_amount numeric)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_balance numeric;
BEGIN
  IF p_amount IS NULL OR p_amount < 0 THEN
    RAISE EXCEPTION 'Invalid amount';
  END IF;
  UPDATE public.profiles
     SET balance = balance - p_amount
   WHERE user_id = p_user_id
     AND balance >= p_amount
  RETURNING balance INTO new_balance;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;
  RETURN new_balance;
END;
$$;
GRANT EXECUTE ON FUNCTION public.deduct_balance(uuid, numeric) TO service_role;

-- 6. Atomic gift-code consumption (prevents concurrent over-redemption)
CREATE OR REPLACE FUNCTION public.consume_gift_code(p_code_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count int;
BEGIN
  UPDATE public.gift_codes
     SET used_count = used_count + 1
   WHERE id = p_code_id
     AND used_count < max_uses;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count > 0;
END;
$$;
GRANT EXECUTE ON FUNCTION public.consume_gift_code(uuid) TO service_role;