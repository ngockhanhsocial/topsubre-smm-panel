-- 1) Remove SePay API key from site_settings (keep only in secrets)
DELETE FROM public.site_settings WHERE key = 'sepay_api_key_display';

-- 2) Block self-tampering of sensitive profile columns
REVOKE UPDATE (balance, total_points, is_banned, api_key, email_verified) ON public.profiles FROM authenticated, anon;

-- 3) Baseline non-negative balance/points guard
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_balance_non_negative') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_balance_non_negative CHECK (balance >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_points_non_negative') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_points_non_negative CHECK (total_points >= 0);
  END IF;
END $$;