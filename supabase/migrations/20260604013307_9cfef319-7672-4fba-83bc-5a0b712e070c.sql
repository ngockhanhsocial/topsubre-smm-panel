
-- services: revoke full SELECT, grant SELECT only on non-cost columns
REVOKE SELECT ON public.services FROM anon, authenticated;
GRANT SELECT (id,category_id,name,description,price_per_1000,min_quantity,max_quantity,provider_service_id,provider_id,is_active,sort_order,created_at,order_mode,enable_reactions,name_color,server_status,server_status_color,reaction_mode,service_type,allow_dripfeed,allow_refill,allow_cancel,avg_completion_time,rank_prices)
  ON public.services TO anon, authenticated;

-- service_servers: same pattern, hide cost_price
REVOKE SELECT ON public.service_servers FROM anon, authenticated;
GRANT SELECT (id,service_id,server_no,name,provider_id,provider_service_id,price_per_1000,markup_percent,min_quantity,max_quantity,status,is_default,is_active,sort_order,note,created_at,updated_at)
  ON public.service_servers TO anon, authenticated;

-- child_site_settings: hide telegram_bot_token from owners
REVOKE SELECT ON public.child_site_settings FROM anon, authenticated;
GRANT SELECT (id,child_site_id,site_name,site_description,announcement_html,show_announcement,bank_accounts,auto_deposit_enabled,deposit_syntax,welcome_message,created_at,updated_at)
  ON public.child_site_settings TO authenticated;
-- writes still allowed via existing table privileges (INSERT/UPDATE remain table-level)

-- child_sites: hide api_token, prevent owners from updating it
REVOKE SELECT, UPDATE ON public.child_sites FROM anon, authenticated;
GRANT SELECT (id,user_id,domain,admin_username,admin_email,contact_zalo,status,nameservers,admin_note,markup_percent,auto_bank,is_active,created_at,updated_at)
  ON public.child_sites TO authenticated;
GRANT UPDATE (domain,admin_username,admin_email,contact_zalo,nameservers,admin_note,markup_percent,auto_bank,is_active)
  ON public.child_sites TO authenticated;

-- Keep service_role unrestricted
GRANT ALL ON public.services, public.service_servers, public.child_site_settings, public.child_sites TO service_role;
