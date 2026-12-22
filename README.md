# KÉO CRACKER CÙNG NOEL BẺ LÁI – microsite mini-game

Dự án học tập MKTH310 (không phải trang chính thức của Nestlé). Web tĩnh, không cần build.

```
keo-cracker-noel/
├── index.html        các màn: trang chủ, hộp quà, kéo cracker, mở quà, nhận quà, Santa Card, chia sẻ, cây thông…
├── style.css
├── game.js           toàn bộ logic; CONFIG ở đầu file (FRAMES, ORNAMENT_SLOTS, xác suất quà, hạn mức voucher…)
├── config.js         điền Supabase URL + anon key để bật backend (để trống = offline)
├── api.js            gọi Supabase bằng fetch, không cần SDK
├── admin.html/.js    trang quản trị (thống kê, duyệt thiệp, tạo mã, xuất CSV)
├── the-le.html       thể lệ chương trình vòng quay giải lớn
├── supabase/schema.sql   database, quyền, hàm (chạy 1 lần, chạy lại cũng được; có bảng grand_wins + hàm grand_spin)
├── tools/make-frame-holes.py   khoét ô ảnh trong suốt cho ảnh khung mới
└── assets/
    ├── video/   intro.mp4 (H.264 Main 3.1, yuv420p, AAC, +faststart, 720x1280, 2,4MB), intro.webm (VP9 + Opus, 1,8MB), poster intro-first.jpg, intro-last.jpg
    ├── img/     cracker.png, cracker-left.png, cracker-right.png, cracker-sticker.png (ảnh sản phẩm thật), frame-*.png, tree-off.jpg, tree-on.jpg, kitkat-logo*.png, santa.png
    └── audio/   jingle-bells.mp3
```

## Luồng chơi
**Vừa mở link** (lần đầu trong ngày): video intro phủ màn hình, tự phát **không tiếng** (muted + playsinline, trình duyệt nào cũng cho tự phát). Nút nổi "🔊 Chạm để nghe ông Noel" ở dưới (hoặc chạm lên video): bật tiếng, tua về 0, phát lại có tiếng; lần chạm này cũng mở khoá nhạc nền nhưng giữ ở 0 tới khi hết video. Nút "Bỏ qua" góc trên phải, hiện sau 2 giây.
→ **Hết video / Bỏ qua**: khung cuối là nền đỏ trơn #BC1222 → crossfade 0,4s sang giao diện game cùng nền #BC1222 (logo, tiêu đề, số lượt) và **Hộp quà bí mật** nảy lên. Nhạc nền lên 35% nếu đã mở khoá, nếu chưa thì bật ở lần chạm đầu tiên.
→ **Hộp quà**: chạm 3 lần (lượt bị trừ khi hộp bật nắp) → **Kéo cracker** 5 giây → **BỤP** → **Mở quà** → Nhận quà (SĐT + OTP giả lập) → Santa Card 9:16 → Story → Cây thông → hết lượt.

- **3 kiểu kéo** (`CONFIG.PULL_MODES`) xoay vòng theo số lượt đã mở trong ngày: lượt 1 Kéo co, lượt 2 Canh nhịp, lượt 3 Giữ & thả, lượt 4 lại Kéo co… Trước mỗi lượt có màn hướng dẫn 1 dòng + icon động 1,5 giây. Lượt thách đấu bạn bè luôn là Kéo co.
  - Kéo co: vuốt / chạm liên tục 5 giây (máy tính: kéo chuột, Space / → liên tục).
  - Canh nhịp (`CONFIG.RHYTHM`): kim chạy qua lại, nhanh dần; chạm / Space / click khi kim ở vùng vàng, trúng 3 lần là nổ. Trượt: cracker rung, ông Noel nói "Suýt nữa!". 8 giây vẫn tự nổ.
  - Giữ & thả (`CONFIG.HOLD`): giữ ngón / chuột / Space cho kim chạy, thả ở vùng xanh. Thả càng chuẩn pháo giấy càng nhiều, câu khen càng "xịn". Luôn nổ.
- **Bộ sưu tập Noel** (nút 🛍️ góc trên): mỗi lượt gán 1 khung Santa Card + 1 vị KitKat (ưu tiên món chưa có); khung được gán là khung mặc định khi tạo thiệp. Đủ 6/6: huy hiệu "Chuyên gia nghỉ ngơi" + 1 lượt quay giải lớn (1 lần). Khung độc quyền "Noel vàng" là ô thưởng thêm, không tính vào 6/6. Lưu trên thiết bị.
- **Vòng quay giải lớn** (`CONFIG.GRAND_PRIZES`, `CAMPAIGN_DAYS`): mỗi mã cracker thật hợp lệ = 1 lượt quay, hoàn thành Bộ sưu tập = 1 lượt. Kết quả quyết định trước khi quay, quay 3 giây. Giải hiện vật: xác thực SĐT (OTP giả lập) + địa chỉ; voucher: xác thực SĐT rồi hiện mã; giải khuyến khích: +2 lượt + mở khoá khung "Noel vàng". Thể lệ: `the-le.html` (còn chỗ `[ngày bắt đầu]`… cần điền).
  - **Giới hạn số lượng giải:** khi bật Supabase, hàm `grand_spin` bốc thăm và đếm trên máy chủ → giới hạn tổng và theo ngày đúng cho mọi người chơi; mỗi mã chỉ quay 1 lần và phải là mã chính người đó đã đổi. Khi chạy offline, mọi đếm nằm trên từng thiết bị → giới hạn KHÔNG đúng cho toàn chiến dịch. Lượt quay từ Bộ sưu tập: máy chủ chỉ chặn 1 lần/người chơi, chưa kiểm tra được người đó có đủ bộ thật (bộ sưu tập lưu trên máy).
- Lần mở thứ 2 trong ngày: không tự phát intro, vào thẳng hộp quà; có nút "▶ Xem lại lời chào của ông Noel".
- Link thách đấu `?duel=` / mã `?code=`: xem intro xong thì vào màn thách đấu / nhập mã.
- Video không tải hoặc không phát được (lỗi, play() bị từ chối, 4 giây không chạy): ẩn video, hiện ông Noel + bong bóng "Ho ho, hold on! Đến giờ nghỉ rồi!" 1,5 giây rồi vào game.

## Video chạy trên cả điện thoại và máy tính
- `<video muted playsinline preload="auto" poster=...>` với 2 `<source>`: mp4 trước, webm sau. Không dùng Fullscreen API.
- intro.mp4: H.264 Main 3.1, yuv420p, AAC, +faststart, 720x1280, 2,4MB. intro.webm: VP9 + Opus, 1,7MB. **0,58 giây cuối được làm mờ dần về #BC1222** vì khung cuối của video gốc vẫn còn pháo giấy và viền tối, không phải đỏ trơn.
- Điện thoại: video phủ toàn màn hình dọc. Máy tính (cửa sổ rộng từ 600px): khung điện thoại 9:16 ở giữa (`height: min(100vh, 900px); aspect-ratio: 9/16`), nền đỏ có tuyết hai bên; game hiện trong cùng khung.
- **Máy chủ phải hỗ trợ Range request (trả 206)** – Safari không phát mp4 nếu không có. Netlify, Vercel, GitHub Pages đều có; `python3 -m http.server` thì không (dùng `npx http-server`).
- Encode lại video mới:
  ```
  VF="scale=720:1280:in_color_matrix=bt601:in_range=tv,format=gbrp,fade=t=out:st=7.42:d=0.58:color=0xBC1222,scale=out_color_matrix=bt601:out_range=tv,format=yuv420p"
  TAG="-colorspace smpte170m -color_primaries bt709 -color_trc bt709 -color_range tv"
  ffmpeg -i goc.mp4 -vf "$VF" -r 24 -c:v libx264 -profile:v main -level 3.1 -b:v 2350k -maxrate 3000k -bufsize 4M $TAG -c:a aac -b:a 96k -af "afade=t=out:st=7.6:d=0.44" -movflags +faststart intro.mp4
  ffmpeg -i goc.mp4 -vf "$VF" -r 24 -c:v libvpx-vp9 -b:v 1900k $TAG -c:a libopus -b:a 96k -af "afade=t=out:st=7.6:d=0.44" intro.webm
  ```
  (st=7.42 = độ dài video − 0,6 giây. Phải gắn thẻ màu `-colorspace` như trên, nếu không Chrome đọc sai ma trận màu và khung cuối sáng hơn #BC1222.)

## Chỉnh tay (mở `index.html?debug=1` để xem khung hướng dẫn)
1. **`CONFIG.FRAMES[].photo`** – ô đặt ảnh người chơi trên từng khung (pixel trên ảnh 1080x1920). Ở chế độ debug, ô ảnh viền xanh dương, ô joke viền xanh lá, vùng an toàn story (8% trên, 10% dưới) tô hồng. Toạ độ hiện tại đo tự động từ lỗ khoét, đã rộng hơn lỗ 7px mỗi bên.
2. **`CONFIG.FRAMES[].joke`** – ô kem in Santa's Joke / thử thách.
3. **`CONFIG.ORNAMENT_SLOTS`** – 40 vị trí quả châu (% theo ảnh cây). Ở chế độ debug, mỗi vị trí hiện số thứ tự. Vị trí hiện tại xếp theo hình tam giác của tán cây, nên chỉnh lại cho rơi đúng các cành trống.
4. **`CONFIG.TWINKLES`** – 16 đốm đèn nhấp nháy (hiện khi cây sáng > 30%).
5. Khung **"Noel hội bạn"** (`frame-hoiban.png`) đã in sẵn logo, "Noel … be like…", nhãn SANTA'S JOKE, slogan, hashtag, nên đặt `baked: true`: canvas không vẽ lại các chữ đó, chỉ in câu joke/thử thách vào ô. Muốn chữ "Noel hội bạn" riêng thì cần ảnh khung không in chữ.
6. **`CONFIG.FRAMES[].sticker`** – sticker cracker thật trên Santa Card: `{x, y, w, rot}` (x, y là tâm). Phần tử đầu là sticker chính ở góc dưới ô ảnh (rộng ~34% thẻ, nghiêng -8°); các phần tử sau che cracker do AI vẽ sẵn trong ảnh khung. Ở chế độ debug, sticker có viền hồng.
7. Cây thông: 2 sticker dưới gốc cây chỉnh ở `.tree-sticker--a/--b` trong style.css (vị trí % theo ảnh cây).
8. Thay ảnh khung mới: chạy `tools/make-frame-holes.py` để khoét ô ảnh trong suốt (giữ phần ông Noel đè lên mép), rồi điền toạ độ nó in ra vào `photo`.

## Lượt chơi & phần thưởng
- Chơi không cần đăng ký. 2 lượt/ngày (localStorage + cookie), mã cracker +3, chia sẻ +1/ngày, thách bạn +1 cho cả hai.
- Nhận voucher: SĐT → OTP "gửi qua Zalo" **giả lập** (mã demo `123456`) → nhận mã. Mỗi số 1 voucher/ngày, hạn mức `VOUCHER_DAILY_LIMIT` (mặc định 150/ngày); hết hạn mức vẫn cho chơi. Chỉ lưu mã băm SHA-256 của số điện thoại.
- **Bản thật bắt buộc chuyển sang máy chủ:** gửi/kiểm tra OTP (Zalo ZNS), hạn mức voucher, đếm lượt, kiểm tra mã cracker. Khi bật Supabase, hạn mức + 1 số/1 ngày + mã cracker đã được kiểm tra trên server (hàm `claim_voucher`, `redeem_code`), nhưng OTP vẫn là giả lập.

## Chạy thử
- **Offline:** mở thẳng `index.html`. Bản offline chấp nhận mã cracker 6 chữ/số bất kỳ (mỗi mã 1 lần trên máy đó).
- Test nhanh: `index.html?code=NOEL24` tự điền mã. Console: `KKC.addPlays(5)` thêm lượt, `KKC.reset()` xoá dữ liệu.
- Video: nên chạy qua http(s) có Range request (Netlify/Vercel/GitHub Pages hoặc `npx http-server`).

## Bật backend (Supabase, miễn phí) – khoảng 10 phút
1. https://supabase.com → **New project** (Region: Southeast Asia (Singapore)).
2. **SQL Editor → New query** → dán toàn bộ `supabase/schema.sql` → **Run**. (Đã có project từ trước thì chạy lại file này để thêm bảng voucher.)
3. **Project Settings → API**: copy **Project URL** và khoá **anon / public** vào `config.js`. Không bao giờ dán khoá `service_role`.
4. **Authentication → Users → Add user** (tích Auto Confirm), rồi chạy:
   `insert into public.admins (user_id) select id from auth.users where email = 'email-cua-ban@example.com';`
5. Mở `admin.html` và đăng nhập.

Mã demo: `NOEL24`, `KITKAT`, `XMAS25`, `BREAK4`, `SANTA1`. Mã thật tạo theo lô trong trang admin (CSV gồm mã + link `?code=` để in QR). Hạn mức voucher phía server: hàm `voucher_daily_limit()` trong schema.sql.

## Deploy
Netlify (kéo thả thư mục vào https://app.netlify.com/drop), Vercel (Framework *Other*) hoặc GitHub Pages. Có link thì điền `SITE_URL` trong `game.js`.

## Đo lường
`track(event, data)` → `window.dataLayer` + console (+ bảng `events` khi bật backend): landing_view, start_click, intro_autoplay, intro_unmute, intro_skip, intro_complete, intro_fallback (kèm lý do), intro_replay, box_tap, box_open, pull_mode_start (mode), pull_start, pull_pop, collection_item, collection_complete, grand_spin, grand_win (prize id), grand_claim, gift_reveal, card_frame_select, card_created, share_click, filter_click, code_redeem, otp_verified, voucher_claim, duel_create, duel_play, tree_view, buy_click.

## Giới hạn của bản demo
- OTP Zalo, mã voucher là giả lập.
- Link filter TikTok và nút mua đang là "#" (đã gắn UTM), sửa ở `CONFIG.FILTER_LINK`, `CONFIG.BUY_LINKS`.
- Ảnh cây thông đổi sang JPG (≈200KB mỗi ảnh thay vì 1,2MB PNG), cùng nội dung.
- Thiệp đăng lên cây hiện ngay; admin ẩn sau nếu không phù hợp.
