-- Menu configuration table for admin to customize user sidebar
CREATE TABLE public.menu_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_key text UNIQUE NOT NULL,
  label text NOT NULL,
  icon text DEFAULT '',
  href text NOT NULL,
  is_visible boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  menu_group text NOT NULL DEFAULT 'main',
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.menu_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read menu_config" ON public.menu_config FOR SELECT USING (true);
CREATE POLICY "Admins can manage menu_config" ON public.menu_config FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Seed default menu items
INSERT INTO public.menu_config (menu_key, label, icon, href, sort_order, menu_group, is_system) VALUES
  ('home', 'Trang chủ', '🏠', '/dashboard', 1, 'main', true),
  ('account', 'Thông tin tài khoản', '👤', '/account', 2, 'main', false),
  ('deposit', 'Nạp Tiền', '🏦', '/deposit', 3, 'main', false),
  ('support', 'Liên Hệ Hỗ Trợ', '💬', '/support', 4, 'main', false),
  ('favorites', 'Dịch vụ yêu thích', '❤️', '/favorites', 5, 'extra', false),
  ('referral', 'Giới thiệu bạn bè', '🎁', '/referral', 6, 'extra', false),
  ('activity', 'Nhật ký hoạt động', '📋', '/activity-log', 7, 'extra', false),
  ('pricing', 'Bảng giá & Cấp bậc', '💰', '/pricing', 8, 'extra', false),
  ('status', 'Trạng thái hệ thống', '📡', '/status', 9, 'extra', false),
  ('api', 'API Docs', '🔗', '/api-docs', 10, 'extra', false),
  ('tools', 'Tiện Ích Miễn Phí', '🛠️', '/tools', 11, 'tools', false),
  ('admin', 'Quản Trị Viên', '🛡️', '/admin', 12, 'admin', true);