---
name: Multi-Server per Service
description: SMM Panel multi-server architecture — each service has multiple servers with different providers/prices, user picks server when ordering, place-order routes accordingly
type: feature
---

## Schema
- `service_servers` (id, service_id, server_no, name, provider_id, provider_service_id, price_per_1000, cost_price, markup_percent, min/max_quantity, status, is_default, is_active, sort_order, note)
- `orders.service_server_id` — track which server an order used
- Naming: "Server X: [Name]"

## Trigger
- `enforce_order_charge` đọc `service_server_id`, override giá theo server, chặn server paused/maintenance.

## UI
- Admin: dropdown "Quản lý máy chủ" trên `/admin/services` → `ServiceServersDialog`
- User (Services.tsx): `ServerSelector` hiển thị grid card chọn server, auto-pick default. Giá `pricePerUnit` lấy từ server đã chọn.

## Edge Function `place-order`
- Đọc `order.service_server_id`, lấy `provider_id` + `provider_service_id` từ `service_servers` (fallback về `services` nếu trống).
- Skip nếu server không active / paused / maintenance.

## RLS
- Admin: full CRUD. Anon/auth: SELECT khi `is_active=true`.
