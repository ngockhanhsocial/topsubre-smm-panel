CREATE OR REPLACE VIEW public.api_provider_public AS
SELECT id, name, is_active
FROM public.api_providers
WHERE is_active = true;

GRANT SELECT ON public.api_provider_public TO anon;
GRANT SELECT ON public.api_provider_public TO authenticated;
GRANT ALL ON public.api_provider_public TO service_role;

DO $$
DECLARE
  internal_secret text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  project_url text := 'https://ogetviktwffkwynxuqeo.supabase.co';
BEGIN
  INSERT INTO public.site_settings(key, value)
  VALUES ('internal_cron_secret', internal_secret)
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname IN (
    'auto-sync-every-6h',
    'order-status-sync-every-5min',
    'process-scheduled-orders-every-1min'
  );

  PERFORM cron.schedule(
    'auto-sync-every-6h',
    '0 */6 * * *',
    format($cmd$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-internal-cron-secret', %L
        ),
        body := jsonb_build_object('source', 'pg_cron')
      ) AS request_id;
    $cmd$, project_url || '/functions/v1/auto-sync', internal_secret)
  );

  PERFORM cron.schedule(
    'order-status-sync-every-5min',
    '*/5 * * * *',
    format($cmd$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-internal-cron-secret', %L
        ),
        body := jsonb_build_object('source', 'pg_cron')
      ) AS request_id;
    $cmd$, project_url || '/functions/v1/order-status-sync', internal_secret)
  );

  PERFORM cron.schedule(
    'process-scheduled-orders-every-1min',
    '*/1 * * * *',
    format($cmd$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-internal-cron-secret', %L
        ),
        body := jsonb_build_object('source', 'pg_cron')
      ) AS request_id;
    $cmd$, project_url || '/functions/v1/process-scheduled-orders', internal_secret)
  );
END $$;