REVOKE SELECT ON public.api_providers FROM anon;
REVOKE SELECT ON public.orders FROM anon;
REVOKE SELECT ON public.ranks FROM anon;

GRANT SELECT ON public.platforms TO anon;
GRANT SELECT ON public.categories TO anon;
GRANT SELECT ON public.services TO anon;
GRANT SELECT ON public.service_servers TO anon;
GRANT SELECT ON public.site_settings TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.platforms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_servers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_providers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT SELECT ON public.ranks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_settings TO authenticated;

GRANT ALL ON public.platforms TO service_role;
GRANT ALL ON public.categories TO service_role;
GRANT ALL ON public.services TO service_role;
GRANT ALL ON public.service_servers TO service_role;
GRANT ALL ON public.api_providers TO service_role;
GRANT ALL ON public.orders TO service_role;
GRANT ALL ON public.ranks TO service_role;
GRANT ALL ON public.site_settings TO service_role;

REVOKE EXECUTE ON FUNCTION public.sync_child_order_status() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_deposit_completed() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_order_status_change() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_order_charge() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.earn_loyalty_points() FROM anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.get_user_total_deposit(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_total_spent(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_rank(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_admin_role(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_admin_permission(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;

GRANT EXECUTE ON FUNCTION public.get_user_total_deposit(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_total_spent(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_rank(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_role(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname IN (
  'auto-sync-every-6h',
  'order-status-sync-every-5min',
  'process-scheduled-orders-every-1min'
);

SELECT cron.schedule(
  'auto-sync-every-6h',
  '0 */6 * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/auto-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', current_setting('app.settings.cron_secret', true)
    ),
    body := jsonb_build_object('source', 'pg_cron')
  ) AS request_id;
  $$
);

SELECT cron.schedule(
  'order-status-sync-every-5min',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/order-status-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', current_setting('app.settings.cron_secret', true)
    ),
    body := jsonb_build_object('source', 'pg_cron')
  ) AS request_id;
  $$
);

SELECT cron.schedule(
  'process-scheduled-orders-every-1min',
  '*/1 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/process-scheduled-orders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', current_setting('app.settings.cron_secret', true)
    ),
    body := jsonb_build_object('source', 'pg_cron')
  ) AS request_id;
  $$
);