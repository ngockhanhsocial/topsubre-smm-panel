-- Fix permissive INSERT policy - only allow system/admin inserts
DROP POLICY "System can insert notifications" ON public.notifications;

CREATE POLICY "Admins can insert notifications" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));