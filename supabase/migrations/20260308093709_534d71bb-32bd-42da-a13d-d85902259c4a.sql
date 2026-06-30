
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS server_status text NOT NULL DEFAULT 'active';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS server_status_color text;
