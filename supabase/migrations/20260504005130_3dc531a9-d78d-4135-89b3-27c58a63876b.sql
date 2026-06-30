-- Re-grant INSERT/UPDATE/DELETE to authenticated role on services.
-- RLS policy "Admins can manage services" still restricts actual access to admins.
GRANT INSERT, UPDATE, DELETE ON public.services TO authenticated;