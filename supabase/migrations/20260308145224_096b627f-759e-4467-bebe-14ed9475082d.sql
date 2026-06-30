
-- Add reaction_mode column to services (replaces enable_reactions boolean)
-- Values: 'none' (no reactions), 'single' (1 reaction, auto from provider), 'multi' (user picks multiple)
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS reaction_mode text NOT NULL DEFAULT 'none';

-- Migrate existing data: enable_reactions=true becomes 'multi'
UPDATE public.services SET reaction_mode = 'multi' WHERE enable_reactions = true;

-- Add enable_bulk_order to categories (per-category bulk ordering toggle)
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS enable_bulk_order boolean NOT NULL DEFAULT false;
