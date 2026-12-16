# The Great Christmas Break: Breaking Squad microsite (MVP prototype)

Link chơi thử: https://claude.ai/artifact/BuM6b8GcZHCqCqkKGTgjr8
Toàn bộ source nằm trong một file `index.html` (HTML + CSS + JS thuần, không framework, không build).

## Có gì trong bản này
| Brief | Đã làm |
|---|---|
| 01 Landing | Key visual SVG (Routine World xám bị thanh KitKat bẻ đôi, Christmas Wonderland), CTA START YOUR BREAK, đếm số thành viên |
| 02 Character Selection | Student / Office Worker, quyết định bộ chướng ngại vật |
| 03 Gameplay (bản cũ, đã thay) | Canvas 2D, 3 làn, chạm trái/phải, vuốt hoặc phím ← →. Student: MATH book, bài F, DEADLINE, HW. Office: email 99+, FILE, MEETING 9:00, KPI. 3 mạng |
| 04 BREAK MODE | Đủ 3 mảnh KitKat thì hiện BREAK NOW!, nhấn giữ/vuốt để bẻ thanh, âm "Snap!" (tổng hợp bằng WebAudio), flash, nền chuyển xám sang lễ hội, chướng ngại biến thành quà/chuông, 25 giây Christmas time (cả game dưới 1 phút) |
| Điểm | Bell +10, Gift +20, Piece +30, BREAK +50, Hoàn thành +100, màn hình tổng kết |
| 05 Personalization | 4 nhân vật kiểu sinh vật lông xù mắt to (thiết kế riêng), dựng theo lớp: áo len (4 màu), màu da/lông (5), kiểu tóc (4), màu tóc (4), trang trí tóc (5), biểu cảm (4), phụ kiện (6). Nhân vật được gợi ý theo cách chơi, người chơi đổi được |
| ID Card | Canvas 1080×1350 (tỉ lệ 4:5 cho IG), phong cách clipboard: khung chân dung, tên chữ script, Position, con dấu BREAK!, Highlights viết tay (Superpower, Mood, Score, Catchphrase) |
| Share | Tải PNG, Facebook sharer, copy caption + hashtag cho IG/TikTok, copy link, mời bạn (link `#invite` để đo referral) |
| 06 Christmas Tree | Mỗi người 1 ornament hình thanh KitKat mini (doc id = mã người dùng nên không trùng), chơi lại chỉ cập nhật điểm. Realtime, chú thích theo nhân vật, mốc 10/50/100/... (mốc đầu tiên bật đèn), xem chi tiết khi nhấn ornament, Squad gallery top 10 |
| Privacy | Checkbox đồng ý công khai. Không đồng ý thì ornament ẩn danh và biệt danh không được lưu |
| Tracking | `track(name, props)`: đẩy vào `window.dataLayer` (sẵn cho GTM/GA4), đếm local, và cộng vào `events/<user>` trong db. Chủ artifact thấy bảng số liệu ở cuối trang cây thông |

## Thay asset thật
- Wordmark: `.wm` trong header và `KitKat` cuối hàm `makeCard()`; thay bằng `<img>` logo chính thức.
- Nhân vật: `charSVG()` đã chia lớp (body → head → face → accessory). Muốn dùng PNG thì vẽ chồng các PNG theo đúng thứ tự đó, cả trong `makeCard()` (`drawImage` từng lớp).
- Âm "Snap!": `SFX.snap()`; thay bằng `new Audio('snap.mp3').play()`.
- Cấu hình: `SHARE_URL`, `HASHTAGS`, `MILESTONES`, `WONDER_SECONDS`, `PIECE_GAP` ở đầu script.

## Khi chuyển sang host thật
Bản prototype dùng db của Claude artifact (`claude.use("db")`, collection `tree` và `events`). Lên production thay 3 chỗ: `contribute()` (upsert ornament), `subscribeTree()` (realtime list) và `flushEv()` (counter) bằng Firebase/Supabase hoặc API riêng; giữ khoá là một session/device id để chống trùng. Facebook/TikTok/IG chỉ hiển thị preview khi link là public.

## Breaking Squad trong trải nghiệm
Landing có mục "Breaking Squad là ai?" giới thiệu 4 kiểu thành viên; trước khi chơi có màn briefing nhiệm vụ; sau khi tạo ID Card người chơi thấy số thứ tự thành viên.

## Cập nhật: game Phá băng (thay game chạy làn)
- The Routine đóng băng Giáng sinh. Nhấn liên tục (hoặc Space) để nứt rồi vỡ từng tảng băng, combo tăng tới x5 khi nhấn nhanh.
- Mỗi tảng băng giữ chuông (+10), quà (+20) hoặc mảnh KitKat (+30). Đủ 3 mảnh thì ra tảng băng BREAK chứa thanh KitKat Santa: phá nó để Snap! (+50) và sang Wonderland, rồi 6 giây Christmas rush (+5 mỗi lần nhấn), về đích +100.
- Cấu hình: `ROUTINE_SECONDS`, `BREAK_TAPS`, `WONDER_SECONDS`.
- Thanh KitKat Santa được vẽ bằng SVG trong `santaBar()`. Muốn dùng ảnh sản phẩm thật thì đặt ảnh cạnh index.html và gán `PRODUCT_IMG = "kitkat-santa.png"` (chỉ nên dùng khi đã được thương hiệu cho phép).
