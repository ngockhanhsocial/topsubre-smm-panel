ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_notifications boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_notify_deposit boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_notify_order boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_notify_refund boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS telegram_notify_deposit boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS telegram_notify_order boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS telegram_notify_refund boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS telegram_notify_news boolean NOT NULL DEFAULT true;