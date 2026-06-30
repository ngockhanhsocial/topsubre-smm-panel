
-- Update api_token default to new format: numeric_id|random_special_chars
-- First add a numeric sequence for child site IDs
CREATE SEQUENCE IF NOT EXISTS child_site_seq START 1000000;

-- Update default to use sequence + random chars
ALTER TABLE public.child_sites 
  ALTER COLUMN api_token SET DEFAULT (
    nextval('child_site_seq')::text || '|' || 
    encode(gen_random_bytes(32), 'base64')
  );
