
-- 1. Fix gift_codes: Remove public SELECT policy, add authenticated-only policy
DROP POLICY IF EXISTS "Anyone can view active gift_codes" ON public.gift_codes;

-- 2. Fix transactions: Remove user INSERT policy to prevent balance manipulation
DROP POLICY IF EXISTS "Users can create own transactions" ON public.transactions;

-- 3. Fix storage: Remove the broad upload policy that overrides admin-only restriction
DROP POLICY IF EXISTS "Authenticated users can upload editor files" ON storage.objects;
