-- Create notifications table
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  is_read boolean NOT NULL DEFAULT false,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can view own notifications
CREATE POLICY "Users can view own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Users can update own notifications (mark as read)
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Admins can manage all notifications
CREATE POLICY "Admins can manage notifications" ON public.notifications
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- System inserts (via service role or triggers)
CREATE POLICY "System can insert notifications" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Trigger: auto-notify on order status change
CREATE OR REPLACE FUNCTION public.notify_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.notifications (user_id, title, message, type, metadata)
    VALUES (
      NEW.user_id,
      CASE NEW.status
        WHEN 'completed' THEN 'Đơn hàng hoàn thành'
        WHEN 'processing' THEN 'Đơn hàng đang xử lý'
        WHEN 'cancelled' THEN 'Đơn hàng đã hủy'
        WHEN 'partial' THEN 'Đơn hàng hoàn thành một phần'
        ELSE 'Cập nhật đơn hàng'
      END,
      'Đơn #' || LEFT(NEW.id::text, 8) || ' đã chuyển sang trạng thái: ' ||
      CASE NEW.status
        WHEN 'completed' THEN 'Hoàn thành'
        WHEN 'processing' THEN 'Đang xử lý'
        WHEN 'cancelled' THEN 'Đã hủy'
        WHEN 'partial' THEN 'Hoàn thành một phần'
        WHEN 'pending' THEN 'Chờ xử lý'
        ELSE NEW.status
      END,
      CASE NEW.status
        WHEN 'completed' THEN 'success'
        WHEN 'cancelled' THEN 'error'
        ELSE 'info'
      END,
      jsonb_build_object('order_id', NEW.id, 'old_status', OLD.status, 'new_status', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_order_status_change
  AFTER UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_order_status_change();

-- Trigger: auto-notify on deposit completed
CREATE OR REPLACE FUNCTION public.notify_deposit_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.type = 'deposit' AND NEW.status = 'completed' AND (OLD IS NULL OR OLD.status IS DISTINCT FROM 'completed') THEN
    INSERT INTO public.notifications (user_id, title, message, type, metadata)
    VALUES (
      NEW.user_id,
      'Nạp tiền thành công',
      'Số tiền ' || TO_CHAR(NEW.amount, 'FM999,999,999') || ' VND đã được cộng vào tài khoản.',
      'success',
      jsonb_build_object('transaction_id', NEW.id, 'amount', NEW.amount)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_deposit_completed
  AFTER INSERT OR UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_deposit_completed();