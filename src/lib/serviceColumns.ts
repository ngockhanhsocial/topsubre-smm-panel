// Explicit column lists for services/service_servers that EXCLUDE cost_price.
// cost_price is revoked from anon/authenticated at the DB level; admins must
// fetch it via the SECURITY DEFINER RPCs `admin_get_services_cost` /
// `admin_get_service_servers_cost`.

export const SERVICE_PUBLIC_COLS = [
  "id",
  "category_id",
  "name",
  "description",
  "price_per_1000",
  "min_quantity",
  "max_quantity",
  "provider_service_id",
  "provider_id",
  "is_active",
  "sort_order",
  "created_at",
  "order_mode",
  "enable_reactions",
  "name_color",
  "server_status",
  "server_status_color",
  "reaction_mode",
  "service_type",
  "allow_dripfeed",
  "allow_refill",
  "allow_cancel",
  "avg_completion_time",
  "rank_prices",
].join(", ");

export const SERVICE_SERVER_PUBLIC_COLS = [
  "id",
  "service_id",
  "server_no",
  "name",
  "provider_id",
  "provider_service_id",
  "price_per_1000",
  "markup_percent",
  "min_quantity",
  "max_quantity",
  "status",
  "is_default",
  "is_active",
  "sort_order",
  "note",
  "created_at",
  "updated_at",
].join(", ");
