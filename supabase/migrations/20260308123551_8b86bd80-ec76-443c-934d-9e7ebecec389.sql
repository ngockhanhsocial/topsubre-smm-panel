
-- Gift codes table
CREATE TABLE public.gift_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  type text NOT NULL DEFAULT 'discount' CHECK (type IN ('discount', 'gift')),
  value numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  max_uses integer NOT NULL DEFAULT 1,
  used_count integer NOT NULL DEFAULT 0,
  min_order numeric NOT NULL DEFAULT 0,
  max_discount numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz DEFAULT NULL,
  UNIQUE(code)
);

-- Gift code usage tracking
CREATE TABLE public.gift_code_usages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id uuid NOT NULL REFERENCES public.gift_codes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  used_at timestamptz NOT NULL DEFAULT now()
);

-- Gift code failed attempts tracking
CREATE TABLE public.gift_code_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  attempt_count integer NOT NULL DEFAULT 1,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz DEFAULT NULL
);

-- RLS for gift_codes
ALTER TABLE public.gift_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage gift_codes" ON public.gift_codes FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Anyone can view active gift_codes" ON public.gift_codes FOR SELECT USING (is_active = true);

-- RLS for gift_code_usages
ALTER TABLE public.gift_code_usages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage gift_code_usages" ON public.gift_code_usages FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can view own usages" ON public.gift_code_usages FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own usages" ON public.gift_code_usages FOR INSERT WITH CHECK (auth.uid() = user_id);

-- RLS for gift_code_attempts
ALTER TABLE public.gift_code_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage gift_code_attempts" ON public.gift_code_attempts FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can manage own attempts" ON public.gift_code_attempts FOR ALL USING (auth.uid() = user_id);
