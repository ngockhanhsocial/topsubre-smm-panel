-- Update enforce_order_charge to honor service_server price/min/max when service_server_id is set
CREATE OR REPLACE FUNCTION public.enforce_order_charge()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  svc_price numeric;
  srv_price numeric;
  srv_active boolean;
  srv_status text;
  rank_discount numeric := 0;
  computed numeric;
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.charge := COALESCE(NEW.charge, 0);
    IF NEW.charge < 0 THEN NEW.charge := 0; END IF;
    RETURN NEW;
  END IF;

  IF NEW.service_id IS NULL THEN
    RAISE EXCEPTION 'service_id is required';
  END IF;

  SELECT price_per_1000 INTO svc_price FROM public.services WHERE id = NEW.service_id AND is_active = true;
  IF svc_price IS NULL THEN
    RAISE EXCEPTION 'Service not found or inactive';
  END IF;

  -- If a specific server chosen, validate and use its price
  IF NEW.service_server_id IS NOT NULL THEN
    SELECT price_per_1000, is_active, status INTO srv_price, srv_active, srv_status
      FROM public.service_servers
      WHERE id = NEW.service_server_id AND service_id = NEW.service_id;
    IF srv_price IS NULL OR srv_active IS NOT TRUE THEN
      RAISE EXCEPTION 'Selected server is unavailable';
    END IF;
    IF srv_status = 'paused' OR srv_status = 'maintenance' THEN
      RAISE EXCEPTION 'Selected server is paused/maintenance';
    END IF;
    svc_price := srv_price;
  END IF;

  SELECT COALESCE(rank_discount,0) INTO rank_discount FROM public.get_user_rank(NEW.user_id);

  computed := (svc_price * GREATEST(NEW.quantity,0) / 1000.0);
  computed := computed * (1 - COALESCE(rank_discount,0)/100.0);
  IF computed < 0 THEN computed := 0; END IF;

  NEW.charge := ROUND(computed::numeric, 2);
  RETURN NEW;
END;
$function$;