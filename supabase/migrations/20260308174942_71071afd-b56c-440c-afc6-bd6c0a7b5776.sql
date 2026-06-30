
-- Create admin_audit_logs table
CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL DEFAULT '',
  target_id text DEFAULT '',
  details jsonb DEFAULT '{}'::jsonb,
  ip_address text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Create admin_permissions table
CREATE TABLE public.admin_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role public.app_role NOT NULL,
  permission text NOT NULL,
  is_allowed boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(role, permission)
);

-- Enable RLS
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_permissions ENABLE ROW LEVEL SECURITY;

-- RLS policies for admin_audit_logs
CREATE POLICY "Admins and managers can view audit logs"
ON public.admin_audit_logs FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "Any admin role can insert audit logs"
ON public.admin_audit_logs FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'staff'));

CREATE POLICY "Only super admin can delete audit logs"
ON public.admin_audit_logs FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- RLS policies for admin_permissions
CREATE POLICY "Admins can manage permissions"
ON public.admin_permissions FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Staff and managers can view permissions"
ON public.admin_permissions FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'staff') OR public.has_role(auth.uid(), 'manager'));

-- Insert default permissions
INSERT INTO public.admin_permissions (role, permission, is_allowed) VALUES
('staff', 'view_dashboard', true), ('staff', 'view_orders', true), ('staff', 'manage_orders', true),
('staff', 'view_tickets', true), ('staff', 'manage_tickets', true), ('staff', 'view_users', true),
('staff', 'view_services', true), ('staff', 'view_transactions', true), ('staff', 'view_notifications', true),
('staff', 'manage_notifications', true), ('staff', 'manage_users', false), ('staff', 'manage_services', false),
('staff', 'manage_transactions', false), ('staff', 'manage_settings', false), ('staff', 'manage_security', false),
('staff', 'manage_roles', false), ('staff', 'view_audit_logs', false),
('manager', 'view_dashboard', true), ('manager', 'view_orders', true), ('manager', 'manage_orders', true),
('manager', 'view_tickets', true), ('manager', 'manage_tickets', true), ('manager', 'view_users', true),
('manager', 'manage_users', true), ('manager', 'view_services', true), ('manager', 'manage_services', true),
('manager', 'view_transactions', true), ('manager', 'manage_transactions', true), ('manager', 'view_notifications', true),
('manager', 'manage_notifications', true), ('manager', 'manage_settings', false), ('manager', 'manage_security', false),
('manager', 'manage_roles', false), ('manager', 'view_audit_logs', true),
('admin', 'view_dashboard', true), ('admin', 'view_orders', true), ('admin', 'manage_orders', true),
('admin', 'view_tickets', true), ('admin', 'manage_tickets', true), ('admin', 'view_users', true),
('admin', 'manage_users', true), ('admin', 'view_services', true), ('admin', 'manage_services', true),
('admin', 'view_transactions', true), ('admin', 'manage_transactions', true), ('admin', 'view_notifications', true),
('admin', 'manage_notifications', true), ('admin', 'manage_settings', true), ('admin', 'manage_security', true),
('admin', 'manage_roles', true), ('admin', 'view_audit_logs', true);

-- Helper functions
CREATE OR REPLACE FUNCTION public.has_admin_permission(_user_id uuid, _permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.admin_permissions ap ON ur.role = ap.role
    WHERE ur.user_id = _user_id AND ap.permission = _permission AND ap.is_allowed = true
    AND ur.role IN ('admin', 'manager', 'staff')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin_role(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin', 'manager', 'staff')
  )
$$;

-- Indexes
CREATE INDEX idx_audit_logs_admin_id ON public.admin_audit_logs(admin_id);
CREATE INDEX idx_audit_logs_created_at ON public.admin_audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON public.admin_audit_logs(action);
