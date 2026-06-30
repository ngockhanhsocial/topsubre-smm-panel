
-- Auto-sync child_site_orders status when parent order status changes
CREATE OR REPLACE FUNCTION public.sync_child_order_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    UPDATE public.child_site_orders
    SET status = NEW.status, updated_at = now()
    WHERE parent_order_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS sync_child_order_status_trigger ON public.orders;
CREATE TRIGGER sync_child_order_status_trigger
  AFTER UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_child_order_status();

-- Enable realtime for child_site_orders for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.child_site_orders;
