
-- Fix 1: Protect password_hash column on child_site_users
-- Replace the broad ALL policy for owners with separate policies that exclude password_hash on SELECT

-- Drop the existing broad owner policy
DROP POLICY IF EXISTS "Owners can manage own site users" ON public.child_site_users;

-- Create separate SELECT policy using a view approach - revoke column-level access
REVOKE SELECT (password_hash) ON public.child_site_users FROM authenticated;
REVOKE SELECT (password_hash) ON public.child_site_users FROM anon;

-- Recreate owner policies for each operation
CREATE POLICY "Owners can select own site users" ON public.child_site_users
FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM child_sites cs WHERE cs.id = child_site_users.child_site_id AND cs.user_id = auth.uid()));

CREATE POLICY "Owners can insert own site users" ON public.child_site_users
FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM child_sites cs WHERE cs.id = child_site_users.child_site_id AND cs.user_id = auth.uid()));

CREATE POLICY "Owners can update own site users" ON public.child_site_users
FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM child_sites cs WHERE cs.id = child_site_users.child_site_id AND cs.user_id = auth.uid()));

CREATE POLICY "Owners can delete own site users" ON public.child_site_users
FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM child_sites cs WHERE cs.id = child_site_users.child_site_id AND cs.user_id = auth.uid()));

-- Fix 2: Hide sensitive columns on services table from non-admin users
REVOKE SELECT (cost_price, provider_id, provider_service_id) ON public.services FROM anon;
REVOKE SELECT (cost_price, provider_id, provider_service_id) ON public.services FROM authenticated;

-- Grant these columns back to service_role (used by edge functions)
GRANT SELECT (cost_price, provider_id, provider_service_id) ON public.services TO service_role;

-- Fix 3: Restrict editor-uploads storage to admin-only uploads with explicit UPDATE policy
-- Drop existing permissive INSERT policy for all authenticated users
DROP POLICY IF EXISTS "Authenticated users can upload" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their editor uploads" ON storage.objects;

-- Create admin-only INSERT policy for editor-uploads
CREATE POLICY "Only admins can upload to editor-uploads" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'editor-uploads' AND public.has_role(auth.uid(), 'admin'::app_role));

-- Create admin-only UPDATE policy for editor-uploads (prevent unintended overwrites per Supabase recommendation)
CREATE POLICY "Only admins can update editor-uploads" ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'editor-uploads' AND public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (bucket_id = 'editor-uploads' AND public.has_role(auth.uid(), 'admin'::app_role));

-- Create admin-only DELETE policy for editor-uploads
CREATE POLICY "Only admins can delete editor-uploads" ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'editor-uploads' AND public.has_role(auth.uid(), 'admin'::app_role));
