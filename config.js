/* =========================================================
   CẤU HÌNH BACKEND (Supabase)
   - Để trống 2 dòng dưới = chạy offline, mọi dữ liệu chỉ lưu trên máy (localStorage).
   - Điền URL + anon key của project Supabase = dữ liệu mọi người chơi được gom về 1 chỗ:
     cây thông chung, mã cracker dùng 1 lần, bảng xếp hạng, thách đấu, thống kê.
   - anon key là khoá CÔNG KHAI (được phép để trong web tĩnh). Tuyệt đối KHÔNG dán service_role key vào đây.
   Xem README.md mục "Bật backend" để lấy 2 giá trị này.
   ========================================================= */
window.KKC_CONFIG = {
  SUPABASE_URL: 'https://jhsmoctcoazkojyukaca.supabase.co',        // ví dụ: 'https://abcdxyz.supabase.co'
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impoc21vY3Rjb2F6a29qeXVrYWNhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NTYyNDQsImV4cCI6MjExMzUzMjI0NH0.xKoKGYRbsKeV0-1onVnHzfyTh74hl95xOzW8f_fmuHQ'    // ví dụ: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9....'
};
