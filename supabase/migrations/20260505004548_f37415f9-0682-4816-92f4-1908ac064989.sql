
-- Multi-server per service (SMM Panel standard)
CREATE TABLE IF NOT EXISTS public.service_servers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  server_no integer NOT NULL DEFAULT 1,
  name text NOT NULL DEFAULT '',
  provider_id uuid REFERENCES public.api_providers(id) ON DELETE SET NULL,
  provider_service_id text DEFAULT '',
  price_per_1000 numeric NOT NULL DEFAULT 0,
  cost_price numeric NOT NULL DEFAULT 0,
  markup_percent numeric NOT NULL DEFAULT 0,
  min_quantity integer NOT NULL DEFAULT 10,
  max_quantity integer NOT NULL DEFAULT 100000,
  status text NOT NULL DEFAULT 'active',
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_servers_service ON public.service_servers(service_id);
CREATE INDEX IF NOT EXISTS idx_service_servers_provider ON public.service_servers(provider_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_service_servers_service_no ON public.service_servers(service_id, server_no);

ALTER TABLE public.service_servers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage service_servers"
ON public.service_servers FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- FIX: Restrict SELECT to public columns only, hiding cost_price from anonymous users
CREATE POLICY "Anyone can view active service_servers"
ON public.service_servers FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- Column-level security: hide cost_price, provider_id, provider_service_id from non-admins
REVOKE SELECT (cost_price, provider_id, provider_service_id) ON public.service_servers FROM anon;
REVOKE SELECT (cost_price, provider_id, provider_service_id) ON public.service_servers FROM authenticated;

-- Grant sensitive columns only to service_role (used by edge functions and admin operations)
GRANT SELECT (cost_price, provider_id, provider_service_id) ON public.service_servers TO service_role;

DROP TRIGGER IF EXISTS trg_service_servers_updated ON public.service_servers;
CREATE TRIGGER trg_service_servers_updated
BEFORE UPDATE ON public.service_servers
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Optional: track which server an order used
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS service_server_id uuid REFERENCES public.service_servers(id) ON DELETE SET NULL;
