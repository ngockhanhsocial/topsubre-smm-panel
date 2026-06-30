REVOKE EXECUTE ON FUNCTION public.sync_child_order_status() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.notify_deposit_completed() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.notify_order_status_change() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_order_charge() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.earn_loyalty_points() FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.get_user_total_deposit(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_total_spent(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_rank(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_admin_role(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_admin_permission(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_user_total_deposit(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_total_spent(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_rank(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_role(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;