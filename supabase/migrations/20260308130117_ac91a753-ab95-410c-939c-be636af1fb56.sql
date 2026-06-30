
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS admin_note text DEFAULT NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS admin_note text DEFAULT NULL;
