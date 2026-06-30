
CREATE TABLE public.feature_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL DEFAULT '1.0',
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'feature',
  icon text DEFAULT '🚀',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  details jsonb DEFAULT '[]'::jsonb
);

ALTER TABLE public.feature_updates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage feature_updates" ON public.feature_updates FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Seed with current features
INSERT INTO public.feature_updates (version, title, description, category, icon, details) VALUES
('2.5', 'Quản lý NCC API chuyên sâu', 'Hệ thống kết nối API nhà cung cấp với đồng bộ tự động, markup theo cấp bậc, quy đổi tỷ giá và lọc HTML.', 'feature', '🔌', '["Đồng bộ dịch vụ/giá/tên tự động","Markup riêng cho 4 cấp bậc (Retail/CTV/Agent/NPP)","Quy đổi tỷ giá ngoại tệ","Lọc HTML nội dung nhập"]'::jsonb),
('2.5', 'Quản lý Menu động', 'Admin có thể thêm menu mới tùy chỉnh và xóa menu với xác nhận an toàn.', 'feature', '📋', '["Thêm menu mới với tên, icon, nhóm, đường dẫn","Xóa menu có xác nhận AlertDialog","Chỉ xóa được menu không phải hệ thống"]'::jsonb),
('2.5', 'Dashboard Admin nâng cấp', 'Bổ sung grid quản lý nhanh 20 tính năng trên Dashboard Admin.', 'improvement', '📊', '["Truy cập nhanh 20 module quản trị","Icon màu sắc phân biệt","Hover animation chuyên nghiệp"]'::jsonb),
('2.4', 'Flash Sale & Mã giảm giá', 'Hệ thống khuyến mãi flash sale theo thời gian và mã giảm giá đa dạng.', 'feature', '⚡', '["Tạo flash sale với thời hạn","Áp dụng cho toàn bộ hoặc dịch vụ cụ thể","Mã giảm giá với giới hạn sử dụng"]'::jsonb),
('2.4', 'Hệ thống cấp bậc & Điểm thưởng', 'Phân cấp người dùng theo tổng nạp và tích điểm thưởng tự động.', 'feature', '👑', '["Cấp bậc tự động theo tổng nạp","Giảm giá theo cấp bậc","Tích điểm khi đặt hàng thành công"]'::jsonb),
('2.3', 'Phân quyền Admin', 'Hệ thống phân quyền chi tiết cho Admin, Manager, Staff.', 'security', '🛡️', '["3 cấp quyền: Admin/Manager/Staff","Phân quyền theo từng chức năng","Audit log theo dõi hành động"]'::jsonb),
('2.3', 'Bảo mật nâng cao', 'Quản lý sự kiện bảo mật, chặn IP và theo dõi đăng nhập.', 'security', '🔒', '["Theo dõi sự kiện bảo mật","Chặn IP đáng ngờ","Log đăng nhập chi tiết"]'::jsonb);
