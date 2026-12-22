/* =========================================================
   CẤU HÌNH BACKEND (Supabase)
   - Để trống 2 dòng dưới = chạy offline, mọi dữ liệu chỉ lưu trên máy (localStorage).
   - Điền URL + anon key của project Supabase = dữ liệu mọi người chơi được gom về 1 chỗ:
     cây thông chung, mã cracker dùng 1 lần, bảng xếp hạng, thách đấu, thống kê.
   - anon key là khoá CÔNG KHAI (được phép để trong web tĩnh). Tuyệt đối KHÔNG dán service_role key vào đây.
   Xem README.md mục "Bật backend" để lấy 2 giá trị này.
   ========================================================= */
window.KKC_CONFIG = {
  SUPABASE_URL: '',        // ví dụ: 'https://abcdxyz.supabase.co'
  SUPABASE_ANON_KEY: ''    // ví dụ: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9....'
};
