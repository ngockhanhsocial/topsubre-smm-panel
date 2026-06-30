-- Referral codes table
CREATE TABLE public.referral_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text UNIQUE NOT NULL,
  commission_percent numeric NOT NULL DEFAULT 5,
  total_referrals integer NOT NULL DEFAULT 0,
  total_earned numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Unique constraint per user
CREATE UNIQUE INDEX idx_referral_codes_user ON public.referral_codes(user_id);

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own referral code" ON public.referral_codes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own referral code" ON public.referral_codes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage referral_codes" ON public.referral_codes FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Referral earnings table
CREATE TABLE public.referral_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  referred_user_id uuid,
  order_id uuid,
  amount numeric NOT NULL DEFAULT 0,
  commission_percent numeric NOT NULL DEFAULT 5,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_earnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own referral earnings" ON public.referral_earnings FOR SELECT USING (auth.uid() = referrer_id);
CREATE POLICY "Admins can manage referral_earnings" ON public.referral_earnings FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Referral bank accounts (user adds bank info for withdrawal)
CREATE TABLE public.referral_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  bank_name text NOT NULL,
  account_number text NOT NULL,
  account_holder text NOT NULL,
  is_default boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_referral_bank_user ON public.referral_bank_accounts(user_id) WHERE is_default = true;

ALTER TABLE public.referral_bank_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own bank accounts" ON public.referral_bank_accounts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own bank accounts" ON public.referral_bank_accounts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own bank accounts" ON public.referral_bank_accounts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own bank accounts" ON public.referral_bank_accounts FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage referral_bank_accounts" ON public.referral_bank_accounts FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Referral withdrawals table
CREATE TABLE public.referral_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  bank_name text NOT NULL,
  account_number text NOT NULL,
  account_holder text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_note text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_withdrawals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own withdrawals" ON public.referral_withdrawals FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own withdrawals" ON public.referral_withdrawals FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage referral_withdrawals" ON public.referral_withdrawals FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));