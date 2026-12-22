/* =========================================================
   KÉO CRACKER CÙNG NOEL BẺ LÁI – game.js
   Web tĩnh, không build, không backend. Dữ liệu lưu localStorage.
   Các chỗ cần nối backend sau này được đánh dấu  // [BACKEND]
   ========================================================= */
(function () {
  'use strict';

  /* =======================================================
     1. CẤU HÌNH (sửa ở đây)
     ======================================================= */
  const Api = window.Api || { online: false };
  const CONFIG = {
    SITE_URL: '',                 // để trống = tự lấy link trang hiện tại. Khi deploy có thể điền 'https://ten-mien.vn/'
    MUSIC_SRC: 'assets/audio/jingle-bells.mp3',
    MUSIC_VOL: 0.35,              // âm lượng nhạc nền bình thường
    MUSIC_DUCK: 0.15,             // âm lượng nhạc nền lúc đang kéo
    VIDEO: {                      // video mở đầu: nguồn mp4 + webm nằm trong thẻ <video> ở index.html
      SKIP_AFTER_MS: 2000,        // nút "Bỏ qua" hiện sau 2 giây (mọi thiết bị)
      FAIL_MS: 4000               // 4 giây không phát được / đứng hình -> bỏ video, vào game bằng animation thay thế
    },
    BOX_TAPS: 3,                  // số lần chạm để mở hộp quà

    /*  KIỂU KÉO – xoay vòng theo số lượt đã chơi trong ngày: lượt 1 → mode 1, lượt 2 → mode 2, lượt 3 → mode 3, lượt 4 → mode 1…
        Lượt thách đấu bạn bè luôn dùng "Kéo co". line / lineDesk: câu hướng dẫn 1 dòng (điện thoại / máy tính) hiện 1,5 giây. */
    PULL_MODES: [
      { id: 'tug',    name: 'Kéo co',     icon: '💪',
        line: 'Vuốt sang phải hoặc chạm liên tục!', lineDesk: 'Kéo chuột hoặc nhấn Space / → liên tục!',
        hint: '👉 Giữ đầu phải, <b>vuốt sang phải</b><br>hoặc <b>chạm liên tục</b> để tăng lực!',
        hintDesk: '⌨️ <b>Nhấn Space</b> hoặc <b>kéo chuột</b><br>sang phải liên tục để tăng lực!',
        santa: 'Ông giữ đầu này, cháu kéo đầu kia nhé!' },
      { id: 'rhythm', name: 'Canh nhịp',  icon: '🎯',
        line: 'Chạm khi kim vào vùng vàng – trúng 3 lần!', lineDesk: 'Nhấn Space / click khi kim vào vùng vàng – trúng 3 lần!',
        hint: '🎯 <b>Chạm</b> khi kim nằm trong <b>vùng vàng</b><br>Trúng 3 lần là BỤP!',
        hintDesk: '🎯 <b>Nhấn Space</b> hoặc <b>click</b> khi kim<br>nằm trong <b>vùng vàng</b> – trúng 3 lần!',
        santa: 'Canh cho chuẩn nha cháu!' },
      { id: 'hold',   name: 'Giữ & thả',  icon: '✋',
        line: 'Giữ để kéo căng, thả khi kim vào vùng xanh!', lineDesk: 'Giữ Space hoặc chuột, thả khi kim vào vùng xanh!',
        hint: '✋ <b>Giữ ngón tay</b> cho kim chạy,<br><b>thả ra</b> khi kim vào <b>vùng xanh</b>!',
        hintDesk: '✋ <b>Giữ Space</b> hoặc <b>giữ chuột</b>,<br><b>thả ra</b> khi kim vào <b>vùng xanh</b>!',
        santa: 'Giữ chặt, thả đúng lúc nhé!' }
    ],
    MODE_INTRO_MS: 1500,          // màn hướng dẫn trước mỗi lượt kéo
    RHYTHM: {                     // "Canh nhịp"
      HITS: 3, TIME_MS: 8000,     // trúng 3 lần là nổ; 8 giây vẫn tự nổ (không có thua)
      ZONE: [0.40, 0.62],         // vùng vàng ban đầu (tỷ lệ trên thanh)
      ZONE_SHRINK: 0.85, ZONE_MIN: 0.14, // vùng hẹp lại sau mỗi lần trúng
      SPEED: 0.75, SPEED_UP: 0.06, SPEED_HIT: 0.22 // tốc độ kim (thanh/giây), tăng theo thời gian và mỗi lần trúng
    },
    HOLD: {                       // "Giữ & thả"
      FILL_MS: 1500,              // thời gian kim chạy hết thanh khi giữ
      ZONE: [0.72, 0.88],         // vùng xanh
      TIME_MS: 8000,              // không thao tác trong 8 giây vẫn tự nổ
      TIERS: [                    // câu khen theo độ chuẩn (0..1); chuẩn càng cao pháo giấy càng nhiều
        { min: 0.92, text: 'Bẻ chuẩn như ông Noel! 🎅' },
        { min: 0.75, text: 'Tay nghề tuần lộc! 🦌' },
        { min: 0.5,  text: 'Cũng ra gì đấy nha! 👍' },
        { min: 0,    text: 'Bụp kiểu chill 😎' }
      ]
    },

    /*  GIẢI LỚN – sửa tên giải, tỷ lệ (rate: 0.001 = 0,1%), số lượng tối đa (max) ở đây.
        Được quay khi: nhập mã cracker thật hợp lệ (mỗi mã 1 lượt) HOẶC hoàn thành Bộ sưu tập (1 lượt).
        - Hết số lượng giải nào thì tỷ lệ của giải đó cộng dồn sang giải khuyến khích (max: null).
        - Chia đều theo ngày: mỗi ngày phát tối đa ceil(max / CAMPAIGN_DAYS); hết suất trong ngày -> tạm coi như hết.
        - type: 'physical' (giải hiện vật: xác thực SĐT + địa chỉ), 'voucher' (xác thực SĐT rồi hiện mã), 'bonus'.
        - short: chữ trên ô vòng quay ("|" = xuống dòng). Thứ tự = thứ tự 5 ô trên vòng quay.
        [BẢN THẬT] quay thưởng, đếm số lượng giải và xác thực PHẢI làm trên máy chủ: bảng grand_wins + hàm
        grand_spin trong supabase/schema.sql (sửa số liệu ở đó cho khớp với danh sách này).               */
    GRAND_PRIZES: [
      { id: 'special',     label: 'Thùng 10 hộp KitKat Xmas Cracker', short: 'Thùng|10 hộp',      rate: 0.001, max: 2,   type: 'physical' },
      { id: 'first',       label: 'Combo 3 hộp Xmas Cracker',         short: 'Combo|3 hộp',       rate: 0.005, max: 10,  type: 'physical' },
      { id: 'second',      label: 'Voucher 20.000đ TikTok Shop',      short: 'Voucher|20K TikTok', rate: 0.02,  max: 50,  type: 'voucher', prefix: 'TTS20K' },
      { id: 'third',       label: 'E-voucher 10.000đ Circle K/GS25',  short: 'E-voucher|10K',     rate: 0.05,  max: 150, type: 'voucher', prefix: 'CKGS10K' },
      { id: 'consolation', label: '+2 lượt chơi + khung Santa Card độc quyền “Noel vàng”', short: '+2 lượt|khung vàng', rate: null, max: null, type: 'bonus', plays: 2 }
    ],
    CAMPAIGN_DAYS: 14,            // số ngày chiến dịch (chia đều số lượng giải theo ngày)
    GRAND_SPIN_MS: 3000,          // thời gian quay

    STRETCH_MAX: 1.08,            // cracker giãn ngang tối đa khi kéo (scaleX)
    PLAYS_PER_DAY: 2,
    CODE_BONUS: 3,                // mã cracker thật +3 lượt
    SHARE_BONUS: 1,               // chia sẻ +1 lượt (tối đa 1 lần/ngày)
    DUEL_BONUS: 1,                // thách bạn +1 lượt
    PULL_MS: 5000,                // thời gian kéo tối đa
    TAP_POWER: 7,                 // lực cộng thêm mỗi lần chạm
    SWIPE_POWER: 0.12,            // lực cộng thêm mỗi px vuốt sang phải
    SANTA_PULL: 12,               // ông Noel kéo ngược lại (lực/giây)
    STRONG_FORCE: 70,             // từ mức này trở lên = "Kéo như tuần lộc!"
    TREE_GOAL: 10000,
    TREE_BASE_COUNT: 3120,        // [BACKEND] số quả châu giả lập của cộng đồng, sau này lấy từ API
    GALLERY_MAX: 15,              // số Santa Card tối đa lưu trên máy
    // Bảng xác suất quà (weight cộng lại không cần = 100, sẽ tự chia tỉ lệ)
    PRIZES: [
      { id: 'tiktok10k', label: 'Voucher 10.000đ TikTok Shop', weight: 25, prefix: 'TTS10K' },
      { id: 'v5k',       label: 'Voucher 5.000đ',              weight: 40, prefix: 'KK5K' },
      { id: 'cvs',       label: 'E-voucher Circle K/GS25',      weight: 10, prefix: 'CKGS' },
      { id: 'none',      label: 'Chúc bạn Noel vui, thử lại lượt sau!', weight: 25, prefix: null }
    ],
    BARS: [
      { id: 'classic', name: 'KitKat đỏ', text: 'Kiểu nghỉ Classic: chill nhẹ, nhâm nhi, đầu óc thảnh thơi.' },
      { id: 'milo',    name: 'KitKat MILO', text: 'Kiểu nghỉ Năng lượng: nạp pin xong là quẩy tiếp!' }
    ],
    JOKES: [
      'Noel đến mỗi năm một lần, deadline thì đến mỗi tối.',
      'Ông có 9 con tuần lộc, bạn có 9 tab Chrome. Cả hai đều đang kéo bạn đi đâu đó.',
      'Thức xuyên đêm không làm bạn giỏi hơn, chỉ làm quầng thâm giống kính râm của ông.',
      'Ông chui ống khói, bạn chui vào chăn. Ai cũng có cách nghỉ riêng.',
      'Bài khó quá? Bẻ đôi như KitKat, chia nhỏ ra là xong.',
      'Sao ông không đi thi? Vì ông quen phát quà, không quen nhận điểm.',
      'Ông có danh sách bé ngoan, bạn có danh sách việc chưa làm. Danh sách bạn dài hơn.',
      'Deadline giống ông Noel: ai cũng biết ngày đến mà vẫn bất ngờ.',
      'Ông làm việc một đêm mỗi năm. Đó mới gọi là cân bằng cuộc sống.',
      'Tuần lộc mũi đỏ vì lạnh, mắt bạn đỏ vì thức khuya.',
      'Ông mặc đồ đỏ cả năm cho may. Bạn thử trước hôm thi xem.',
      'Noel này ông không tặng điểm A, ông tặng giờ nghỉ.',
      'Túi quà của ông nặng 100 ký, vẫn nhẹ hơn bài tập nhóm.',
      'Làm nhóm 5 người mà mình bạn làm? Ông cũng giao quà một mình đây.',
      'Ông xuống ống khói còn nhanh hơn bạn ra khỏi giường.',
      "Slide cuối ghi 'Thank you', còn ông ghi 'Nghỉ đi con'.",
      'FA mùa Noel? Ông cũng đi làm đêm 24 đây, có sao đâu.',
      'Người ta có đôi, KitKat có thanh. Bẻ ra là đủ cặp.',
      'Bạn hỏi bao giờ có người yêu? Ông chỉ giao quà, không giao người.',
      'Crush chưa rep? Chắc đang bận viết thư cho ông.',
      'Hội bạn hẹn Noel từ tháng 10, đến giờ vẫn đang chọn quán.',
      'Nhóm chat 12 người, đi chơi có 3. Ông gọi đó là phép màu Noel.',
      'Ông đeo kính râm ban đêm để khỏi thấy deadline của bạn.',
      "File 'final_cuoi_cung_that' à? Ông cũng có danh sách quà bản số 9.",
      'Pin điện thoại 5% là lo sạc, còn pin của bạn thì sao?',
      'Uống ly cà phê thứ tư rồi à? Tuần lộc của ông còn chưa tỉnh bằng bạn.',
      'Ông râu trắng vì tuổi tác, bạn tóc bạc vì đồ án.',
      'Mở sách ra là buồn ngủ, đóng sách lại là tỉnh. Phép thuật đấy!',
      'Kéo cracker còn có quà, kéo deadline chỉ có quầng thâm.',
      'Nghỉ 4 phút không trượt môn đâu, ông hứa với tư cách ông già Noel.'
    ],
    CHALLENGES: [
      'Chụp góc học tập bừa nhất của bạn – càng loạn càng tốt.',
      'Hát 1 câu Jingle Bells bằng giọng ông già Noel.',
      "Đeo kính râm như ông Noel và selfie 1 tấm 'ngầu mùa thi'.",
      'Bẻ KitKat làm đôi, chia cho người ngồi gần nhất.',
      'Đứng dậy vươn vai 10 cái rồi mới được mở sách.',
      "Nhắn cho 1 đứa bạn: 'Nghỉ 4 phút không?'",
      'Vẽ ông Noel bằng tay không thuận trong 30 giây.'
    ],
    VOUCHER_DAILY_LIMIT: 150,     // hạn mức voucher phát ra mỗi ngày (hết vẫn cho chơi, chỉ không phát voucher)
    OTP_DEMO: '123456',           // mã OTP giả lập "gửi qua Zalo"
    FILTER_LINK: '#',             // link filter TikTok "Noel … be like" (tạm "#", tự gắn UTM)

    /*  KHUNG SANTA CARD – xuất story 9:16 (1080x1920). Toạ độ tính theo pixel trên ảnh 1080x1920.
        file   : ảnh khung (PNG, ô ảnh đã được khoét trong suốt – xem tools/make-frame-holes.py)
        photo  : {x, y, w, h, radius} vùng đặt ảnh người chơi. Nên rộng hơn lỗ khoét vài px để không hở mép.
        joke   : {x, y, w, h} ô kem để in Santa's Joke / thử thách
        titleColor / accent : màu chữ tiêu đề và dòng "be like…"
        baked  : true nếu ảnh khung ĐÃ in sẵn logo, tiêu đề, nhãn SANTA'S JOKE, slogan, hashtag -> canvas không vẽ lại các chữ đó
        sticker: [{x, y, w, rot}] ảnh cracker-sticker.png dán lên thẻ (x, y = TÂM sticker; w = rộng px; rot = độ nghiêng).
                 Phần tử đầu = sticker chính ở góc dưới ô ảnh (rộng ~34% thẻ, nghiêng -8°).
                 Các phần tử sau dùng để CHE cracker do AI vẽ sẵn trong ảnh khung (nếu có).
        CHỈNH TAY: nếu ảnh người chơi lệch khỏi ô, sửa photo.x/y/w/h (xem ô đỏ khi mở ?debug=1)        */
    FRAMES: [
      { id: 'muathi',   title: 'Noel mùa thi',  cap: 'Noel mùa thi của mình be like…',  file: 'assets/img/frame-muathi.png',
        photo: { x: 118, y: 497, w: 851, h: 888, radius: 30 }, joke: { x: 107, y: 1420, w: 867, h: 181 },
        titleColor: '#FBF4EC', accent: '#E8B04B', baked: false,
        sticker: [{ x: 790, y: 1318, w: 367, rot: -8 }, { x: 72, y: 1475, w: 190, rot: -72 }, { x: 1010, y: 1415, w: 170, rot: -62 }] },
      { id: 'deadline', title: 'Noel deadline', cap: 'Noel deadline của mình be like…', file: 'assets/img/frame-deadline.png',
        photo: { x: 118, y: 447, w: 843, h: 879, radius: 30 }, joke: { x: 107, y: 1369, w: 866, h: 173 },
        titleColor: '#FBF4EC', accent: '#E8B04B', baked: false,
        sticker: [{ x: 300, y: 1262, w: 367, rot: -8 }, { x: 940, y: 1820, w: 250, rot: -25 }] },
      { id: 'fa',       title: 'Noel FA',       cap: 'Noel FA của mình be like…',       file: 'assets/img/frame-fa.png',
        photo: { x: 157, y: 541, w: 781, h: 788, radius: 30 }, joke: { x: 111, y: 1381, w: 854, h: 198 },
        titleColor: '#FBF4EC', accent: '#E8B04B', baked: false,
        sticker: [{ x: 650, y: 1245, w: 360, rot: -8 }] },
      { id: 'hoiban',   title: 'Noel hội bạn',  cap: 'Noel hội bạn của mình be like…',  file: 'assets/img/frame-hoiban.png',
        photo: { x: 105, y: 483, w: 871, h: 886, radius: 30 }, joke: { x: 111, y: 1414, w: 859, h: 230 },
        titleColor: '#FBF4EC', accent: '#E8B04B', baked: true,
        sticker: [{ x: 810, y: 1300, w: 367, rot: -8 }, { x: 125, y: 1790, w: 220, rot: 45 }, { x: 935, y: 1800, w: 220, rot: -30 }] },
      // KHUNG ĐỘC QUYỀN "Noel vàng": bị khoá tới khi trúng giải khuyến khích của vòng quay giải lớn.
      // exclusive: không tính vào 6 món của Bộ sưu tập (là ô thưởng thêm). Ô ảnh đã khoét bằng make-frame-holes.py (tâm 0.4, 0.4).
      { id: 'noelvang', title: 'Noel vàng',     cap: 'Noel vàng của mình be like…',     file: 'assets/img/frame-noelvang.png',
        photo: { x: 116, y: 446, w: 849, h: 875, radius: 30 }, joke: { x: 114, y: 1375, w: 852, h: 161 },
        titleColor: '#FFE9A8', accent: '#FFE9A8', baked: false, exclusive: true,
        sticker: [{ x: 330, y: 1250, w: 367, rot: -8 }, { x: 175, y: 1815, w: 300, rot: 28 }] }
    ],
    /*  CÂY THÔNG: vị trí 40 quả châu, tính theo % chiều rộng/cao của ảnh cây (tree-off.jpg).
        CHỈNH TAY cho khớp các cành trống (mở ?debug=1 để thấy số thứ tự từng vị trí).               */
    ORNAMENT_SLOTS: [
      { x: 49.0, y: 24.0 }, { x: 43.3, y: 29.0 }, { x: 57.7, y: 29.0 }, { x: 38.1, y: 34.0 }, { x: 56.9, y: 34.0 },
      { x: 39.0, y: 39.0 }, { x: 50.5, y: 39.0 }, { x: 62.0, y: 39.0 }, { x: 33.9, y: 44.0 }, { x: 47.5, y: 44.0 },
      { x: 61.1, y: 44.0 }, { x: 34.8, y: 49.0 }, { x: 45.3, y: 49.0 }, { x: 55.7, y: 49.0 }, { x: 66.2, y: 49.0 },
      { x: 29.6, y: 54.0 }, { x: 41.5, y: 54.0 }, { x: 53.5, y: 54.0 }, { x: 65.4, y: 54.0 }, { x: 30.5, y: 59.0 },
      { x: 40.5, y: 59.0 }, { x: 50.5, y: 59.0 }, { x: 60.5, y: 59.0 }, { x: 70.5, y: 59.0 }, { x: 25.4, y: 64.0 },
      { x: 36.4, y: 64.0 }, { x: 47.5, y: 64.0 }, { x: 58.6, y: 64.0 }, { x: 69.6, y: 64.0 }, { x: 26.2, y: 69.0 },
      { x: 38.4, y: 69.0 }, { x: 50.5, y: 69.0 }, { x: 62.6, y: 69.0 }, { x: 74.8, y: 69.0 }, { x: 21.1, y: 74.0 },
      { x: 31.7, y: 74.0 }, { x: 42.2, y: 74.0 }, { x: 52.8, y: 74.0 }, { x: 63.3, y: 74.0 }, { x: 73.9, y: 74.0 }
    ],
    // Đốm đèn nhấp nháy (CSS) hiện khi cây sáng > 30%. Toạ độ %.
    TWINKLES: [
      { x: 49, y: 15 }, { x: 45, y: 26 }, { x: 55, y: 31 }, { x: 41, y: 37 }, { x: 60, y: 41 }, { x: 37, y: 47 },
      { x: 52, y: 46 }, { x: 64, y: 52 }, { x: 33, y: 57 }, { x: 47, y: 56 }, { x: 68, y: 61 }, { x: 29, y: 66 },
      { x: 56, y: 67 }, { x: 72, y: 72 }, { x: 24, y: 73 }, { x: 44, y: 72 }
    ],
    TREE_PROGRESS_LIGHTS: 0.3,    // tiến độ tối thiểu để bật đốm đèn nhấp nháy
    CHALLENGE_SECONDS: 240,       // đồng hồ nghỉ 4 phút
    TAGLINE: 'Tách nhẹ nghỉ tay, Noel ngay đây!',
    HASHTAGS: '#NoelBeLike #KitKatXmasCracker',
    CAPTION: '{cap} 🎄 Kéo cracker cùng Noel Bẻ Lái tại {link} #NoelBeLike #KitKatXmasCracker',
    PRICE: '35.000đ',             // giá hiển thị cạnh ảnh sản phẩm
    BUY_LINKS: [                  // link tạm "#", gắn UTM tự động
      { id: 'circlek', name: 'Circle K', url: '#' },
      { id: 'gs25',    name: 'GS25',     url: '#' },
      { id: 'tiktok',  name: 'TikTok Shop', url: '#' }
    ],
    UTM: { utm_source: 'microsite', utm_medium: 'out_of_plays', utm_campaign: 'kitkat_xmas_cracker' },
    SAFE_TOP: 0.08,               // story: chừa 8% trên và 10% dưới (giao diện Instagram/TikTok che)
    SAFE_BOTTOM: 0.10
  };

  /* =======================================================
     2. TIỆN ÍCH
     ======================================================= */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function weightedPick(list) {
    const total = list.reduce((s, x) => s + x.weight, 0);
    let r = Math.random() * total;
    for (const x of list) { if ((r -= x.weight) < 0) return x; }
    return list[list.length - 1];
  }
  function randCode(n) {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < n; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return s;
  }
  // base64 an toàn cho URL + hỗ trợ tiếng Việt
  const b64enc = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64dec = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

  /** Đo lường: đẩy vào dataLayer (GTM/GA4) + console. [BACKEND] có thể gửi thêm lên server */
  function track(event, data = {}) {
    const payload = Object.assign({ event, ts: Date.now() }, data);
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
    console.log('[track]', event, data);
    if (Api.online) Api.logEvent(state.pid, event, data); // [BACKEND] bảng events
  }

  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* không hỗ trợ */ } }

  let toastTimer;
  function toast(msg, ms = 2600) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), ms);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* thử cách cũ */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }

  function siteLink() { return CONFIG.SITE_URL || location.href.split(/[?#]/)[0]; }

  /* =======================================================
     3. LƯU TRỮ (localStorage, luôn bọc try/catch)
     [BACKEND] thay load/save bằng API khi có server
     ======================================================= */
  const KEY = 'kkc_state_v1';
  const GKEY = 'kkc_gallery_v1';
  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  // Cookie giữ số lượt cơ bản đã dùng hôm nay (xoá localStorage cũng không có thêm lượt).
  // Đây chỉ là rào cản nhẹ trên thiết bị. [BACKEND] bản thật: đếm lượt trên máy chủ.
  const cookie = {
    get(k) { try { const m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; } },
    set(k, v) { try { document.cookie = `${k}=${encodeURIComponent(v)}; max-age=${60 * 60 * 48}; path=/; SameSite=Lax`; } catch (e) { /* file:// có thể chặn cookie */ } }
  };
  const defaults = () => ({
    day: todayStr(), base: CONFIG.PLAYS_PER_DAY, bonus: 0,
    usedCodes: [], bigSpin: false, lastShareDay: null, lastDuelDay: null,
    duelsPlayed: [], duelsCredited: [], muted: false, name: '', vouchers: [],
    pid: '', bestDay: '', best: 0, pullsTotal: 0,
    introDay: '',                 // ngày đã xem intro (lần 2 trở đi trong ngày thì bỏ qua)
    claims: {},                   // { mã băm số điện thoại: ngày đã nhận voucher }
    voucherDay: '', voucherIssued: 0,
    roundDay: '', roundsToday: 0,  // số lượt đã mở hộp hôm nay (chọn kiểu kéo)
    coll: { frames: [], bars: [], badge: false, unseen: false }, // Bộ sưu tập Noel
    spins: [],                    // lượt quay giải lớn: [{src:'code'|'collection', ref}]
    grandWins: [],                // giải lớn đã trúng
    grandLocal: { total: {}, day: '', today: {} }, // đếm giải trên THIẾT BỊ (bản offline)
    goldFrame: false,             // đã mở khoá khung "Noel vàng"
    jokesSeen: []                 // các câu joke đã hiện trong vòng hiện tại (hết danh sách mới xáo lại)
  });
  const state = Object.assign(defaults(), store.get(KEY, {}));
  if (!Array.isArray(state.jokesSeen)) state.jokesSeen = []; // người chơi cũ chưa có trường này
  let gallery = store.get(GKEY, []);
  function save() { store.set(KEY, state); cookie.set('kkc_plays', state.day + '|' + state.base); }
  function saveGallery() {
    // nếu đầy bộ nhớ thì bỏ bớt ảnh cũ nhất rồi thử lại
    while (gallery.length && !store.set(GKEY, gallery)) gallery.shift();
  }
  // Mã người chơi ẩn danh (để gom dữ liệu trên server, không chứa thông tin cá nhân)
  if (!state.pid) {
    state.pid = 'p' + (window.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : Date.now().toString(36) + randCode(12)).slice(0, 24);
    store.set(KEY, state);
  }
  // Reset lượt theo ngày
  if (state.day !== todayStr()) { state.day = todayStr(); state.base = CONFIG.PLAYS_PER_DAY; save(); }
  (function syncCookie() {
    const c = (cookie.get('kkc_plays') || '').split('|');
    if (c[0] === todayStr() && Number.isFinite(+c[1])) state.base = Math.min(state.base, +c[1]);
  })();

  const playsLeft = () => state.base + state.bonus;
  function consumePlay() {
    if (state.base > 0) state.base--;
    else if (state.bonus > 0) state.bonus--;
    else return false;
    save(); updatePlays(); return true;
  }
  function addPlays(n) { state.bonus += n; save(); updatePlays(); }
  function updatePlays() {
    $('#playsLeft').textContent = playsLeft();
    $$('[data-plays]').forEach((el) => (el.textContent = playsLeft()));
    updateSpinCards();
  }
  /** Thẻ "Vòng quay may mắn" (trang chủ, hộp quà, mở quà): luôn hiện; có lượt thì sáng lên + huy hiệu số */
  function updateSpinCards() {
    const n = state.spins.length;
    $$('[data-spin-card]').forEach((el) => {
      el.classList.toggle('has-spins', n > 0);
      el.querySelector('.spin-sub').textContent = n ? `Bạn có ${n} lượt quay – quay ngay!` : 'Xem cách nhận lượt quay';
      const badge = el.querySelector('.spin-badge');
      badge.hidden = !n; badge.textContent = n;
      el.setAttribute('aria-label', n ? `Vòng quay may mắn: bạn có ${n} lượt quay, quay ngay` : 'Vòng quay may mắn: xem cách nhận lượt quay');
    });
  }

  /** Santa's Joke không lặp: bốc ngẫu nhiên trong các câu CHƯA hiện (tương đương xáo trộn rồi lấy lần lượt).
      Câu đã hiện lưu trong state.jokesSeen (localStorage); dùng hết danh sách mới xáo lại, và không lặp đúng câu vừa gặp. */
  function nextJoke() {
    const all = CONFIG.JOKES;
    let seen = state.jokesSeen.filter((j) => all.includes(j)); // bỏ câu đã bị xoá khỏi CONFIG
    let pool = all.filter((j) => !seen.includes(j));
    if (!pool.length) {
      const last = seen[seen.length - 1];
      seen = last ? [last] : []; // vòng mới: giữ câu vừa gặp để không lặp lại ngay
      pool = all.filter((j) => j !== last);
      if (!pool.length) pool = all.slice();
    }
    const j = pick(pool);
    seen.push(j);
    state.jokesSeen = seen; save();
    return j;
  }

  /* =======================================================
     4. ÂM THANH: nhạc nền + hiệu ứng Web Audio (không cần file)
     ======================================================= */
  const Sound = {
    ctx: null, music: null, gain: null, useGraph: false, started: false,
    hold: false, // true khi đang phát video intro: nhạc được mở khoá nhưng giữ ở mức 0
    get muted() { return state.muted; },
    ensureCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) { try { this.ctx = new AC(); } catch (e) { this.ctx = null; } }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    initMusic() {
      if (this.music) return;
      const a = new Audio(CONFIG.MUSIC_SRC);
      a.loop = true; a.preload = 'auto';
      this.music = a;
      // Qua http(s): dùng GainNode để giảm/tăng nhạc mượt (iOS không cho chỉnh audio.volume).
      // Mở bằng file:// thì dùng audio.volume vì Chrome chặn Web Audio đọc file cục bộ.
      if (/^https?:/.test(location.protocol) && this.ctx) {
        try {
          const src = this.ctx.createMediaElementSource(a);
          this.gain = this.ctx.createGain();
          this.gain.gain.value = CONFIG.MUSIC_VOL;
          src.connect(this.gain).connect(this.ctx.destination);
          this.useGraph = true;
        } catch (e) { this.useGraph = false; }
      }
      if (!this.useGraph) a.volume = CONFIG.MUSIC_VOL;
    },
    /** Gọi trong sự kiện chạm đầu tiên (trình duyệt chặn tự phát) */
    start() {
      this.ensureCtx();
      this.initMusic();
      this.started = true;
      if (this.hold) this.setMusicVol(0, 0);
      if (!this.muted) this.music.play().catch(() => {});
    },
    setMusicVol(v, sec = 0.5) {
      if (!this.music) return;
      if (this.useGraph) {
        const g = this.gain.gain, now = this.ctx.currentTime;
        g.cancelScheduledValues(now);
        if (sec <= 0) g.setValueAtTime(v, now);
        else { g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(v, now + sec); }
      } else {
        try { this.music.volume = v; } catch (e) { /* iOS bỏ qua */ }
      }
    },
    toggle() {
      state.muted = !state.muted; save();
      if (state.muted) { if (this.music) this.music.pause(); }
      else { this.start(); if (!this.hold) this.setMusicVol(CONFIG.MUSIC_VOL, 0.3); }
      renderSoundBtn();
    },
    // ---- hiệu ứng ----
    _ok() { return !this.muted && this.ensureCtx(); },
    noiseBuf(sec) {
      const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    },
    /** Tiếng tim đập / trống: "thịch-thịch" */
    beat(intensity = 0.5) {
      if (!this._ok()) return;
      const c = this.ctx, t = c.currentTime;
      [0, 0.13].forEach((off, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(i ? 95 : 120, t + off);
        o.frequency.exponentialRampToValueAtTime(40, t + off + 0.15);
        g.gain.setValueAtTime(0.0001, t + off);
        g.gain.exponentialRampToValueAtTime((i ? 0.45 : 0.7) * (0.6 + intensity * 0.6), t + off + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.2);
        o.connect(g).connect(c.destination);
        o.start(t + off); o.stop(t + off + 0.22);
      });
    },
    /** Tiếng "BỤP" */
    pop() {
      if (!this._ok()) return;
      const c = this.ctx, t = c.currentTime;
      const n = c.createBufferSource(); n.buffer = this.noiseBuf(0.5);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.4);
      const g = c.createGain(); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      n.connect(f).connect(g).connect(c.destination); n.start(t);
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.35);
      og.gain.setValueAtTime(0.9, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.connect(og).connect(c.destination); o.start(t); o.stop(t + 0.42);
    },
    /** Chuông leng keng */
    bells(delay = 0.1) {
      if (!this._ok()) return;
      const c = this.ctx, t0 = c.currentTime + delay;
      const notes = [1568, 2093, 1760, 2637, 2349, 3136];
      notes.forEach((fq, i) => {
        const t = t0 + i * 0.09;
        [1, 2.76].forEach((mul, k) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o.frequency.value = fq * mul;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(k ? 0.05 : 0.16, t + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t + (k ? 0.4 : 1.1));
          o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.2);
        });
      });
      // tiếng lắc lục lạc
      for (let i = 0; i < 4; i++) {
        const t = t0 + i * 0.16, n = c.createBufferSource(); n.buffer = this.noiseBuf(0.08);
        const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = c.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        n.connect(f).connect(g).connect(c.destination); n.start(t);
      }
    },
    click() {
      if (!this._ok()) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1320, t + 0.05);
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.1);
    }
  };
  function renderSoundBtn() {
    const b = $('#soundBtn');
    b.classList.toggle('is-muted', state.muted);
    b.setAttribute('aria-pressed', String(!state.muted));
    b.setAttribute('aria-label', state.muted ? 'Bật nhạc' : 'Tắt nhạc');
  }
  // tạm dừng nhạc khi rời tab
  document.addEventListener('visibilitychange', () => {
    if (!Sound.music) return;
    if (document.hidden) Sound.music.pause();
    else if (Sound.started && !state.muted) Sound.music.play().catch(() => {});
  });

  /* =======================================================
     5. HIỆU ỨNG: tuyết rơi, dây đèn, pháo giấy
     ======================================================= */
  const app = $('#app');

  function fitCanvas(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = app.clientWidth, h = app.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  const Snow = {
    flakes: [], ctx: null, w: 0, h: 0,
    init() {
      const r = fitCanvas($('#snow')); Object.assign(this, r);
      const n = reduceMotion ? 25 : 55;
      this.flakes = Array.from({ length: n }, () => ({ x: rand(0, this.w), y: rand(0, this.h), r: rand(1, 3.2), s: rand(0.3, 1), d: rand(0, 6.28) }));
      if (reduceMotion) this.draw(0); else requestAnimationFrame((t) => this.loop(t));
    },
    draw(dt) {
      const { ctx, w, h } = this;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      for (const f of this.flakes) {
        if (dt) {
          f.y += f.s * dt * 0.04; f.d += dt * 0.001; f.x += Math.sin(f.d) * 0.3;
          if (f.y > h + 5) { f.y = -5; f.x = rand(0, w); }
        }
        ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, 6.283);
      }
      ctx.fill();
    },
    last: 0,
    loop(t) {
      const dt = Math.min(50, t - (this.last || t)); this.last = t;
      if (!document.hidden) this.draw(dt);
      requestAnimationFrame((tt) => this.loop(tt));
    }
  };

  function buildLights() {
    const box = $('#lights'); box.innerHTML = '';
    const w = app.clientWidth, h = app.clientHeight;
    const colors = ['#E8B04B', '#ff4d5e', '#4fd17a', '#7fd3ff', '#fff3c4'];
    // dây điện uốn lượn trên cùng
    const n = Math.max(8, Math.floor(w / 32));
    let d = 'M0 6';
    for (let i = 0; i < n; i++) { const x0 = (i * w) / n, x1 = ((i + 1) * w) / n; d += ` Q${(x0 + x1) / 2} 16 ${x1} 6`; }
    box.insertAdjacentHTML('beforeend', `<svg class="wire" viewBox="0 0 ${w} 22" preserveAspectRatio="none"><path d="${d}" stroke="#203a20" stroke-width="1.6" fill="none"/></svg>`);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * w) / n;
      addBulb(x - 4, 11, colors[i % colors.length], i);
    }
    // hai bên viền
    const m = Math.floor(h / 70);
    for (let j = 1; j < m; j++) {
      addBulb(2, j * 70, colors[(j + 2) % colors.length], j + 1);
      addBulb(w - 11, j * 70 + 35, colors[(j + 4) % colors.length], j);
    }
    function addBulb(x, y, c, i) {
      const b = document.createElement('i');
      b.className = 'bulb';
      b.style.cssText = `left:${x}px;top:${y}px;--c:${c};--d:${(i % 3) * 0.53}s`;
      box.appendChild(b);
    }
  }

  const Confetti = {
    parts: [], running: false, ctx: null, w: 0, h: 0,
    burst(x, y, n = 170) {
      const r = fitCanvas($('#confetti')); Object.assign(this, r);
      const colors = ['#BC1222', '#FBF4EC', '#1E6B3A', '#E8B04B', '#ffffff'];
      if (reduceMotion) n = 40;
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(4, 13);
        this.parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(3, 7),
          w: rand(6, 11), h: rand(8, 16), rot: rand(0, 6.28), vr: rand(-0.3, 0.3),
          c: pick(colors), shape: Math.random() < 0.25 ? 'circle' : 'rect', life: 0
        });
      }
      if (!this.running) { this.running = true; requestAnimationFrame(() => this.loop()); }
    },
    loop() {
      const { ctx, w, h } = this;
      ctx.clearRect(0, 0, w, h);
      for (const p of this.parts) {
        p.vy += 0.28; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life++;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 6.283); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.life * 0.1)) + 2);
        ctx.restore();
      }
      this.parts = this.parts.filter((p) => p.y < h + 30 && p.life < 260);
      if (this.parts.length) requestAnimationFrame(() => this.loop());
      else { this.running = false; ctx.clearRect(0, 0, w, h); }
    }
  };

  /* =======================================================
     6. ĐIỀU HƯỚNG MÀN HÌNH
     ======================================================= */
  let current = 'home';
  const onEnter = {};
  /** opts.instant: đổi màn không hiệu ứng (dùng khi lớp video đang che, để crossfade mượt) */
  function show(name, opts = {}) {
    const screens = $$('.screen');
    if (opts.instant) screens.forEach((s) => s.classList.add('no-anim'));
    screens.forEach((s) => s.classList.toggle('is-active', s.dataset.screen === name));
    const el = $(`.screen[data-screen="${name}"]`);
    el.scrollTop = 0;
    current = name;
    app.dataset.on = name; // để CSS ẩn/hiện nút túi quà theo màn
    closeModal();
    if (opts.instant) requestAnimationFrame(() => requestAnimationFrame(() => screens.forEach((s) => s.classList.remove('no-anim'))));
    if (onEnter[name]) onEnter[name](opts);
  }
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (go) { Sound.click(); show(go.dataset.go); }
  });

  /* =======================================================
     7. URL: ?code=XXXXXX và ?duel=...
     ======================================================= */
  const params = new URLSearchParams(location.search);
  const CODE_RE = /^[A-Z0-9]{6}$/;
  let urlCode = (params.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (!CODE_RE.test(urlCode)) urlCode = '';
  let pendingDuel = null;
  if (params.get('duel')) {
    try {
      const d = b64dec(params.get('duel'));
      if (d && typeof d.n === 'string' && Number.isFinite(d.f)) {
        pendingDuel = { n: d.n.slice(0, 20) || 'Bạn bè', f: clamp(Math.round(d.f), 0, 99), id: String(d.id || '').slice(0, 16) };
      }
    } catch (e) { pendingDuel = null; }
  }
  function cleanUrl() {
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* file:// có thể chặn */ }
  }

  /* =======================================================
     8. TRANG CHỦ & CHỌN CÁCH VÀO
     ======================================================= */
  function goStart() {
    if (pendingDuel) return show('duel');
    if (urlCode) return openEntry(true);
    startRound();
  }
  $('#homeCodeBtn').addEventListener('click', () => openEntry(true));
  $('#startBtn').addEventListener('click', () => {
    Sound.start();
    track('start_click', { plays_left: playsLeft() });
    goStart();
  });
  $('#treeCta').addEventListener('click', () => { Sound.start(); track('start_click', { from: 'tree' }); goStart(); });

  function openEntry(withCode) {
    show('entry');
    toggleCode(!!withCode);
    if (urlCode) $('#codeInput').value = urlCode;
  }
  function toggleCode(open) {
    $('#codeForm').hidden = !open;
    $('#codeToggle').setAttribute('aria-expanded', String(open));
    if (open) setTimeout(() => $('#codeInput').focus({ preventScroll: true }), 300);
  }
  $('#codeToggle').addEventListener('click', () => toggleCode($('#codeForm').hidden));
  $('#codeInput').addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    setCodeMsg('');
  });
  function setCodeMsg(text, type) {
    const m = $('#codeMsg'); m.textContent = text; m.className = 'form-msg' + (type ? ' is-' + type : '');
  }
  $('#codeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = $('#codeInput').value.trim().toUpperCase();
    if (!CODE_RE.test(code)) return setCodeMsg('Mã gồm đúng 6 chữ hoặc số nhé.', 'err');
    if (state.usedCodes.includes(code)) return setCodeMsg('Mã này đã được dùng rồi 😅', 'err');
    const btn = $('#codeForm button[type=submit]');
    if (Api.online) {
      // Có backend: server kiểm tra mã có thật và chưa ai dùng (mỗi mã 1 lần trên toàn hệ thống)
      btn.disabled = true; setCodeMsg('Đang kiểm tra mã…');
      let r = null;
      try { r = await Api.redeemCode(code, state.pid); } catch (err) { r = { ok: false, reason: 'network' }; }
      btn.disabled = false;
      if (!r || !r.ok) {
        track('code_redeem', { code_valid: false, reason: r && r.reason });
        const why = { invalid: 'Mã không đúng, kiểm tra lại Santa Card nhé.', used: 'Mã này đã được dùng rồi 😅', network: 'Mất kết nối, thử lại sau giây lát nhé.' };
        return setCodeMsg(why[(r && r.reason)] || why.invalid, 'err');
      }
    }
    // Không có backend: bản demo chấp nhận mọi mã 6 ký tự, mỗi mã 1 lần trên máy này
    state.usedCodes.push(code);
    addSpin('code', code); // mỗi mã cracker thật = 1 lượt quay giải lớn
    addPlays(CONFIG.CODE_BONUS);
    urlCode = ''; cleanUrl();
    setCodeMsg(`+${CONFIG.CODE_BONUS} lượt và 1 lượt quay giải lớn 🎡`, 'ok');
    Sound.bells(0);
    track('code_redeem', { code_valid: true, plays_left: playsLeft() });
    setTimeout(() => startRound(), 1100);
  });
  $('#playNowBtn').addEventListener('click', () => startRound());
  $('#haveCodeBtn').addEventListener('click', () => openEntry(true));
  onEnter.entry = () => { updatePlays(); setCodeMsg(''); };
  onEnter.home = () => updatePlays();

  /* =======================================================
     9. MÀN KÉO CRACKER – 3 kiểu kéo xoay vòng theo lượt trong ngày (CONFIG.PULL_MODES)
       tug    "Kéo co"    : vuốt / chạm liên tục 5 giây (máy tính: kéo chuột, Space/→ liên tục)
       rhythm "Canh nhịp" : kim chạy qua lại, chạm / Space khi kim ở vùng vàng, trúng 3 lần là nổ (8 giây vẫn tự nổ)
       hold   "Giữ & thả" : giữ ngón / chuột / Space cho kim chạy, thả ở vùng xanh. Luôn nổ.
     Lượt thách đấu (duel / challenge) luôn dùng "Kéo co" để so lực công bằng.
     Đủ lực / xong thao tác -> cracker.png tách thành cracker-left.png + cracker-right.png.
     ======================================================= */
  const isDesk = () => !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  /** Kiểu kéo cho lượt thường: lượt 1 → mode 1, lượt 2 → mode 2, lượt 3 → mode 3, rồi lặp lại */
  function modeForRound(n) { const M = CONFIG.PULL_MODES; return M[(Math.max(1, n) - 1) % M.length]; }

  const Pull = {
    mode: 'normal', kind: 'tug', ready: false, started: false, done: false,
    power: 0, max: 0, t0: 0, lastX: null, nextBeat: 0, lastVib: 0, force: 0, raf: 0, autoT: 0, introT: 0,
    reset(mode, kind) {
      this.mode = mode; this.kind = kind || 'tug';
      this.ready = false; this.started = false; this.done = false;
      this.power = 0; this.max = 0; this.lastX = null; this.force = 0; this.filled = false; this.lastT = 0;
      // canh nhịp / giữ & thả
      this.pos = 0; this.dir = 1; this.hits = 0; this.misses = 0; this.pressing = false; this.released = false;
      this.zone = this.kind === 'rhythm' ? CONFIG.RHYTHM.ZONE.slice() : CONFIG.HOLD.ZONE.slice();
      cancelAnimationFrame(this.raf); clearTimeout(this.autoT); clearTimeout(this.introT);
      const box = $('#crackerBox');
      box.classList.remove('is-popped');
      box.style.transform = '';
      $('#crackerWrap').style.transform = '';
      $('#popWord').classList.remove('is-on');
      $('#pullResult').hidden = true;
      const M = CONFIG.PULL_MODES.find((m) => m.id === this.kind) || CONFIG.PULL_MODES[0];
      this.M = M;
      // thanh trên cùng
      const skill = this.kind !== 'tug';
      $('.tug').classList.toggle('is-skill', skill);
      $('.tug').dataset.kind = this.kind;
      $('#tugZone').hidden = !skill;
      $('#hitDots').hidden = this.kind !== 'rhythm';
      $$('#hitDots i').forEach((d) => d.classList.remove('on'));
      $('#tugLeft').textContent = skill ? M.icon + ' ' + M.name : '🎅 Noel';
      $('#tugRight').textContent = this.kind === 'rhythm' ? 'Trúng 0/' + CONFIG.RHYTHM.HITS : this.kind === 'hold' ? 'Thả ở vùng xanh' : 'Bạn 💪';
      const secs = this.kind === 'tug' ? CONFIG.PULL_MS : this.kind === 'rhythm' ? CONFIG.RHYTHM.TIME_MS : CONFIG.HOLD.TIME_MS;
      $('#pullTimer').textContent = (secs / 1000).toFixed(1) + 's';
      // gợi ý thao tác theo kiểu kéo (điện thoại / máy tính)
      $('#pullHint .hint-touch').innerHTML = M.hint;
      $('#pullHint .hint-desk').innerHTML = M.hintDesk;
      $('#pullHint').classList.remove('is-hide');
      $('#santaTalk').textContent = mode === 'duel' ? 'Kéo hơn bạn kia đi nào!' : mode === 'challenge' ? 'Kéo thử để lấy lực thách bạn!' : M.santa;
      $('.pull-santa').classList.remove('is-pulling');
      const dt = $('#duelTarget');
      dt.hidden = mode !== 'duel';
      if (mode === 'duel' && pendingDuel) dt.textContent = `🎯 Mục tiêu: hơn ${pendingDuel.f} lực của ${pendingDuel.n}`;
      this.placeZone();
      this.paint();
      // màn hướng dẫn 1 dòng + icon động trong 1,5 giây
      const mi = $('#modeIntro');
      mi.querySelector('.mi-icon').textContent = M.icon;
      mi.querySelector('.mi-name').textContent = M.name;
      mi.querySelector('.mi-line').textContent = isDesk() ? M.lineDesk : M.line;
      mi.hidden = false; mi.classList.remove('is-out');
      track('pull_mode_start', { mode: this.kind, context: mode, round: state.roundsToday || 0 });
      this.introT = setTimeout(() => {
        mi.classList.add('is-out');
        setTimeout(() => { mi.hidden = true; }, 250);
        this.ready = true;
        // canh nhịp & giữ-thả: đồng hồ 8 giây chạy ngay (không có thua: hết giờ vẫn nổ)
        if (this.kind !== 'tug') this.begin();
      }, reduceMotion ? 700 : CONFIG.MODE_INTRO_MS);
    },
    placeZone() {
      const z = $('#tugZone');
      z.style.left = this.zone[0] * 100 + '%';
      z.style.width = (this.zone[1] - this.zone[0]) * 100 + '%';
    },
    begin() {
      if (this.started) return;
      this.started = true; this.t0 = performance.now(); this.nextBeat = 0; this.lastT = 0;
      if (this.kind === 'tug') $('#pullHint').classList.add('is-hide');
      $('.pull-santa').classList.add('is-pulling');
      Sound.setMusicVol(CONFIG.MUSIC_DUCK, 0.3);
      track('pull_start', { mode: this.mode, kind: this.kind, input: this.input || 'touch' });
      this.raf = requestAnimationFrame((t) => this.loop(t));
    },
    buzz(ms = 12) { const now = performance.now(); if (now - this.lastVib > 90) { vibrate(ms); this.lastVib = now; } },

    // ---- thao tác chung (Pointer Events + bàn phím) ----
    /** chạm / bấm chuột / nhấn phím */
    press(input) {
      if (!this.ready || this.done) return;
      this.input = this.input || input;
      if (this.kind === 'tug') return this.add(CONFIG.TAP_POWER);
      if (this.kind === 'rhythm') return this.tapRhythm();
      if (this.kind === 'hold' && !this.pressing && !this.released) {
        this.pressing = true; this.pos = 0; this.dir = 1;
        $('#pullHint').classList.add('is-hide');
        $('#santaTalk').textContent = 'Căng nữa… thả đúng lúc nhé!';
        this.buzz(20);
      }
    },
    /** thả ngón / chuột / phím */
    release() {
      if (this.kind !== 'hold' || !this.pressing || this.done) return;
      this.pressing = false; this.released = true;
      this.finishHold(false);
    },

    // ---- Kéo co ----
    add(v) {
      if (this.done || !this.ready) return;
      if (!this.started) this.begin();
      this.power = clamp(this.power + v, 0, 100);
      if (this.power >= 100) this.filled = true; // đầy lực -> nổ ở khung hình kế tiếp
      this.buzz();
    },

    // ---- Canh nhịp ----
    inZone() { return this.pos >= this.zone[0] && this.pos <= this.zone[1]; },
    tapRhythm() {
      const R = CONFIG.RHYTHM;
      if (this.inZone()) {
        this.hits++;
        $$('#hitDots i').forEach((d, i) => d.classList.toggle('on', i < this.hits));
        $('#tugRight').textContent = `Trúng ${this.hits}/${R.HITS}`;
        $('#santaTalk').textContent = this.hits >= R.HITS ? 'Chuẩn luôn!' : pick(['Trúng rồi!', 'Đẹp!', 'Ngon lành!']);
        Sound.beat(this.hits / R.HITS); this.buzz(25);
        const zb = $('#tugZone'); zb.classList.remove('is-hit'); void zb.offsetWidth; zb.classList.add('is-hit');
        if (this.hits >= R.HITS) { this.finishRhythm(false); return; }
        // vùng vàng hẹp lại và đổi chỗ sau mỗi lần trúng
        const w = Math.max(R.ZONE_MIN, (this.zone[1] - this.zone[0]) * R.ZONE_SHRINK);
        const c = rand(0.18 + w / 2, 0.82 - w / 2);
        this.zone = [c - w / 2, c + w / 2]; this.placeZone();
      } else {
        this.misses++;
        $('#santaTalk').textContent = 'Suýt nữa!';
        const w = $('#crackerWrap'); w.classList.remove('is-miss'); void w.offsetWidth; w.classList.add('is-miss');
        vibrate([20, 40, 20]);
      }
    },
    finishRhythm(timeout) {
      const R = CONFIG.RHYTHM;
      const force = clamp(Math.round(35 + this.hits * 18 - this.misses * 2 + (timeout ? 0 : 8)), 1, 99);
      const praise = this.hits >= R.HITS ? (this.misses === 0 ? 'Canh nhịp như nhạc trưởng! 🎶' : 'Trúng đủ 3 nhịp, ngon! 🎯') : 'Ông Noel giúp một tay nè 😆';
      this.pop(force, { praise, confetti: this.hits >= R.HITS ? 220 : 140, auto: timeout });
    },

    // ---- Giữ & thả ----
    finishHold(timeout) {
      const H = CONFIG.HOLD;
      const c = (this.zone[0] + this.zone[1]) / 2, half = (this.zone[1] - this.zone[0]) / 2;
      // độ chuẩn: 1 khi thả đúng giữa vùng xanh, giảm dần khi xa
      const acc = timeout && !this.released ? 0.25 : clamp(1 - Math.max(0, Math.abs(this.pos - c) - half * 0.25) / 0.6, 0, 1);
      const tier = H.TIERS.find((t) => acc >= t.min) || H.TIERS[H.TIERS.length - 1];
      const force = clamp(Math.round(30 + acc * 69), 1, 99);
      this.lastAcc = acc;
      this.pop(force, { praise: tier.text, confetti: Math.round(60 + acc * 260), auto: timeout, acc });
    },

    loop(t) {
      if (this.done) return;
      const elapsed = t - this.t0;
      const dt = Math.min(0.05, (t - (this.lastT || t)) / 1000); this.lastT = t;
      const total = this.kind === 'tug' ? CONFIG.PULL_MS : this.kind === 'rhythm' ? CONFIG.RHYTHM.TIME_MS : CONFIG.HOLD.TIME_MS;
      let progress;
      if (this.kind === 'tug') {
        this.max = Math.max(this.max, this.power);
        if (!this.filled) this.power = clamp(this.power - CONFIG.SANTA_PULL * dt, 0, 100); // ông Noel kéo ngược nhẹ
        progress = Math.max(this.power / 100, elapsed / total);
        const talk = $('#santaTalk');
        talk.textContent = this.power > 75 ? 'Ho ho, sắp bung rồi!' : this.power > 40 ? 'Ối, khoẻ đấy nha!' : talk.textContent;
      } else if (this.kind === 'rhythm') {
        const R = CONFIG.RHYTHM;
        const speed = R.SPEED + R.SPEED_UP * (elapsed / 1000) + R.SPEED_HIT * this.hits; // tốc độ tăng dần
        this.pos += this.dir * speed * dt;
        if (this.pos >= 1) { this.pos = 1; this.dir = -1; } else if (this.pos <= 0) { this.pos = 0; this.dir = 1; }
        progress = Math.max(this.hits / R.HITS, elapsed / total);
      } else {
        const H = CONFIG.HOLD;
        if (this.pressing) {
          this.pos += this.dir * dt * 1000 / H.FILL_MS;
          if (this.pos >= 1) { this.pos = 1; this.dir = -1; } else if (this.pos <= 0) { this.pos = 0; this.dir = 1; }
          if (performance.now() - this.lastVib > 140) this.buzz(8);
        }
        progress = this.pressing ? this.pos : elapsed / total;
      }
      // tiếng tim đập / trống nhanh dần
      if (elapsed >= this.nextBeat) {
        Sound.beat(progress);
        this.nextBeat = elapsed + (560 - 400 * clamp(progress, 0, 1));
      }
      $('#pullTimer').textContent = Math.max(0, (total - elapsed) / 1000).toFixed(1) + 's';
      this.paint();
      if (this.kind === 'tug' && (this.filled || elapsed >= total)) return this.popTug(elapsed);
      if (this.kind === 'rhythm' && elapsed >= total) return this.finishRhythm(true);
      if (this.kind === 'hold' && elapsed >= total) { this.pressing = false; return this.finishHold(true); }
      this.raf = requestAnimationFrame((tt) => this.loop(tt));
    },
    paint() {
      let stretch, needle;
      if (this.kind === 'tug') {
        const p = this.power;
        $('#tugFill').style.width = p + '%';
        needle = p; stretch = p / 100;
        $('#tugBar').setAttribute('aria-valuenow', Math.round(p));
      } else {
        $('#tugFill').style.width = '0%';
        needle = this.pos * 100;
        stretch = this.kind === 'rhythm' ? this.hits / CONFIG.RHYTHM.HITS : this.pos;
        $('#tugBar').setAttribute('aria-valuenow', Math.round(needle));
        $('#tugZone').classList.toggle('is-in', this.inZone());
      }
      $('#tugKnot').style.left = needle + '%';
      // cracker giãn dần theo chiều ngang (tối đa 1.08), giữ nguyên ảnh, không đổi màu
      const s = 1 + (CONFIG.STRETCH_MAX - 1) * clamp(stretch, 0, 1);
      $('#crackerBox').style.transform = `scaleX(${s.toFixed(4)})`;
      if (!reduceMotion && this.started && (this.kind === 'tug' || this.pressing)) {
        const a = clamp(stretch, 0, 1) * 4.5;
        $('#crackerWrap').style.transform = `translate(${rand(-a, a)}px, ${rand(-a, a)}px) rotate(${rand(-a, a) * 0.3}deg)`;
      } else $('#crackerWrap').style.transform = '';
    },
    popTug(elapsed) {
      const filled = this.filled;
      if (filled) this.max = 100;
      const timeLeft = Math.max(0, (CONFIG.PULL_MS - elapsed) / 1000);
      const force = clamp(Math.round(this.max * 0.85 + (filled ? 5 + timeLeft * 2 : 0)), 1, 99);
      const praise = force >= CONFIG.STRONG_FORCE ? 'Kéo như tuần lộc! 🦌' : 'Kéo nhẹ nhàng kiểu chill 😎';
      this.pop(force, { praise, confetti: 200, filled });
    },
    /** Nổ chung cho mọi kiểu kéo */
    pop(force, o = {}) {
      if (this.done) return;
      this.done = true; this.lastT = 0; this.pressing = false;
      cancelAnimationFrame(this.raf);
      this.force = force;
      $('#crackerWrap').style.transform = '';
      $('#crackerWrap').classList.remove('is-miss');
      const box = $('#crackerBox');
      box.style.transform = '';
      box.classList.add('is-popped'); // ảnh nguyên chiếc ẩn đi, 2 nửa văng ra hai bên
      $('#popWord').classList.add('is-on');
      $('#pullHint').classList.add('is-hide');
      $('.pull-santa').classList.remove('is-pulling');
      $('#santaTalk').textContent = 'BỤP! Ho ho ho!';
      Sound.pop(); Sound.bells(0.12);
      vibrate([80, 40, 160]);
      // pháo giấy đỏ-trắng-xanh-vàng (Giữ & thả: thả càng chuẩn pháo giấy càng nhiều)
      const n = o.confetti || 200;
      const r = box.getBoundingClientRect(), a = app.getBoundingClientRect();
      Confetti.burst(r.left - a.left + r.width / 2, r.top - a.top + r.height / 2, n);
      if (!reduceMotion && n >= 150) setTimeout(() => { Confetti.burst(app.clientWidth * 0.12, app.clientHeight * 0.25, Math.round(n * 0.45)); Confetti.burst(app.clientWidth * 0.88, app.clientHeight * 0.25, Math.round(n * 0.45)); }, 180);
      if (!reduceMotion && n >= 280) setTimeout(() => Confetti.burst(app.clientWidth / 2, app.clientHeight * 0.1, 120), 420);
      setTimeout(() => Sound.setMusicVol(CONFIG.MUSIC_VOL, 1.2), 900);
      track('pull_pop', { mode: this.mode, kind: this.kind, force, filled: !!o.filled, auto: !!o.auto, hits: this.kind === 'rhythm' ? this.hits : undefined, acc: o.acc != null ? Math.round(o.acc * 100) / 100 : undefined, input: this.input || 'touch' });
      recordPull(force, this.mode);

      $('#forceNum').textContent = force;
      $('#forceLine').textContent = o.praise || '';
      $('#afterPullBtn').textContent = this.mode === 'duel' ? 'Xem ai thắng' : this.mode === 'challenge' ? 'Gửi lời thách' : 'Mở quà';
      if (this.mode === 'normal') rollGifts(force);
      if (this.mode === 'challenge' && result) result.force = force;
      setTimeout(() => { $('#pullResult').hidden = false; $('#afterPullBtn').focus({ preventScroll: true }); }, 1000);
      // lượt thường: tự sang màn mở quà (người chơi có thể bấm "Mở quà" sớm hơn)
      if (this.mode === 'normal') this.autoT = setTimeout(() => { if (current === 'pull' && Pull.done) show('gifts'); }, 2800);
    }
  };
  /** Lưu kỷ lục hôm nay trên máy + gửi lên bảng xếp hạng */
  function recordPull(force, mode) {
    if (state.bestDay !== todayStr()) { state.bestDay = todayStr(); state.best = 0; }
    state.best = Math.max(state.best, force);
    state.pullsTotal = (state.pullsTotal || 0) + 1;
    save();
    if (Api.online) Api.submitPull({ player_id: state.pid, nickname: state.name || null, force, mode }).catch(() => {});
  }
  /** mode: 'normal' (lượt chính, kiểu kéo xoay vòng), 'duel' (nhận kèo), 'challenge' (kéo lấy lực để thách bạn) */
  function startPull(mode) {
    const kind = mode === 'normal' ? modeForRound(state.roundsToday || 1).id : 'tug';
    show('pull');
    Pull.reset(mode, kind);
    // bỏ focus khỏi nút cũ để phím Space không "bấm" nhầm nút, đưa focus vào vùng kéo
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); $('#pullZone').focus({ preventScroll: true }); } catch (e) { /* */ }
  }
  (function bindPull() {
    const zone = $('#pullZone');
    zone.addEventListener('pointerdown', (e) => {
      if (Pull.done || current !== 'pull') return;
      e.preventDefault();
      try { zone.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
      Pull.lastX = e.clientX;
      Pull.press(e.pointerType || 'touch'); // chạm / bấm chuột (Giữ & thả: bắt đầu giữ)
    });
    zone.addEventListener('pointermove', (e) => {
      if (Pull.lastX == null || Pull.done || Pull.kind !== 'tug') return;
      const dx = e.clientX - Pull.lastX;
      if (dx > 0) Pull.add(dx * CONFIG.SWIPE_POWER); // vuốt / kéo chuột sang phải
      Pull.lastX = e.clientX;
    });
    const up = () => { Pull.lastX = null; Pull.release(); };
    zone.addEventListener('pointerup', up);
    zone.addEventListener('pointercancel', up);
    zone.addEventListener('lostpointercapture', up);
    const isKey = (e) => e.code === 'Space' || e.key === ' ' || e.key === 'ArrowRight';
    // bàn phím (máy tính): mỗi lần nhấn Space / → là một lần chạm. Giữ phím không tính (trừ kiểu Giữ & thả).
    document.addEventListener('keydown', (e) => {
      if (current !== 'pull') return;
      // vừa nổ xong: chặn phím giữ lặp để không bấm nhầm nút kết quả
      if (Pull.done) { if (e.repeat && (e.code === 'Space' || e.key === 'Enter')) e.preventDefault(); return; }
      if (isKey(e)) {
        e.preventDefault();
        if (!e.repeat) Pull.press('keyboard');
      }
    });
    document.addEventListener('keyup', (e) => {
      if (current !== 'pull' || Pull.done) return;
      if (isKey(e)) { e.preventDefault(); Pull.release(); }
    });
  })();
  $('#afterPullBtn').addEventListener('click', () => {
    if (current !== 'pull' || !Pull.done) return; // chống bấm 2 lần (Space giữ phím / bấm nhanh)
    clearTimeout(Pull.autoT);
    if (Pull.mode === 'duel') showDuelResult(Pull.force);
    else if (Pull.mode === 'challenge') { show('gifts', { replay: false }); openDuelModal(Pull.force); }
    else show('gifts');
  });

  /* =======================================================
     9b. VIDEO MỞ ĐẦU + HỘP QUÀ BÍ MẬT
     Vừa mở link (lần đầu trong ngày): intro tự phát KHÔNG TIẾNG (muted + playsinline: trình duyệt nào cũng cho tự phát).
       - Nút nổi "🔊 Chạm để nghe ông Noel" (hoặc chạm lên video) -> bật tiếng, tua về 0, phát lại có tiếng.
         Lần chạm này cũng "mở khoá" nhạc nền nhưng giữ ở mức 0 tới khi video kết thúc.
       - Nút "Bỏ qua" (góc trên phải) hiện sau 2 giây.
     Hết video / Bỏ qua: khung cuối là nền đỏ trơn #BC1222 -> crossfade 0,4s sang hộp quà (nảy lên).
     Lỗi (error, không tải được, play() bị từ chối, đứng hình quá 4 giây): ẩn video, hiện ông Noel + bong bóng
     1,5 giây rồi vào game. Không bao giờ kẹt màn hình.
     ======================================================= */
  const videoEl = $('#videoEl'), videoLayer = $('#videoLayer');
  const Intro = {
    active: false,
    failed: false,
    /** withSound: true khi gọi từ nút bấm (Xem lại) – thử phát có tiếng; false khi tự phát lúc mở trang */
    play({ withSound = false, onDone }) {
      if (this.active) return;
      this.active = true;
      const self = this;
      const unmuteBtn = $('#unmuteBtn'), skipBtn = $('#skipBtn');
      const lastSource = videoEl.querySelector('source:last-of-type');
      let done = false, skipT = 0, watch = 0, lastTime = -1, stillSince = performance.now();

      app.classList.add('intro-on');            // ẩn nút loa của trang khi đang có video
      Sound.hold = true; Sound.setMusicVol(0, 0.2); // nhạc nền giữ ở 0 trong lúc phát video
      videoLayer.hidden = false;
      videoLayer.classList.remove('fade-out');
      videoLayer.classList.add('is-on');
      document.documentElement.classList.remove('intro-boot');

      const cleanup = () => {
        clearTimeout(skipT); clearInterval(watch);
        videoEl.onended = videoEl.onerror = videoEl.onstalled = null;
        if (lastSource) lastSource.onerror = null;
        videoLayer.onclick = null; unmuteBtn.onclick = skipBtn.onclick = null;
        unmuteBtn.hidden = true; skipBtn.hidden = true;
      };
      const releaseMusic = () => {
        Sound.hold = false;
        if (Sound.started && !state.muted) Sound.setMusicVol(CONFIG.MUSIC_VOL, 1.2); // nhạc nền lên 35% nếu đã mở khoá
      };
      // Hết video hoặc Bỏ qua: đổi màn bên dưới ngay, rồi mờ dần lớp video 0,4s (cùng nền đỏ -> không thấy khoảng trắng)
      const finish = (how) => {
        if (done) return; done = true; cleanup();
        track(how === 'skip' ? 'intro_skip' : 'intro_complete', how === 'skip' ? { at: Math.round(videoEl.currentTime * 10) / 10 } : {});
        onDone(how);
        releaseMusic();
        videoLayer.classList.add('fade-out');
        setTimeout(() => {
          try { videoEl.pause(); } catch (e) { /* */ }
          videoLayer.hidden = true; videoLayer.classList.remove('is-on', 'fade-out');
          app.classList.remove('intro-on');
          self.active = false;
        }, 420);
      };
      // Video lỗi: ông Noel + bong bóng thay cho video trong 1,5 giây rồi vào game
      const fail = (why) => {
        if (done) return; done = true; cleanup(); self.failed = true;
        track('intro_fallback', { reason: why });
        try { videoEl.pause(); } catch (e) { /* */ }
        const fb = $('#introFallback');
        fb.hidden = false; fb.classList.remove('is-out');
        videoLayer.hidden = true; videoLayer.classList.remove('is-on', 'fade-out');
        setTimeout(() => {
          onDone('fallback');
          releaseMusic();
          fb.classList.add('is-out');
          setTimeout(() => { fb.hidden = true; app.classList.remove('intro-on'); self.active = false; }, 400);
        }, reduceMotion ? 900 : 1500);
      };
      const unmute = () => {
        if (done || !videoEl.muted) return;
        if (state.muted) { state.muted = false; save(); renderSoundBtn(); }
        Sound.start();                              // mở khoá nhạc nền (đang giữ ở 0)
        unmuteBtn.hidden = true;
        videoEl.muted = false;
        try { videoEl.currentTime = 0; } catch (e) { /* */ } // tua về 0, phát lại có tiếng
        lastTime = -1; stillSince = performance.now();
        const p = videoEl.play();
        track('intro_unmute');
        if (p && p.catch) p.catch(() => { videoEl.muted = true; videoEl.play().catch(() => {}); unmuteBtn.hidden = false; });
      };

      // với 2 <source>, lỗi tải báo ở thẻ <source> cuối cùng; lỗi giải mã báo ở <video>
      videoEl.onerror = () => fail('media_error_' + (videoEl.error ? videoEl.error.code : 0));
      if (lastSource) lastSource.onerror = () => fail('source_error');
      videoEl.onended = () => finish('ended');
      // "stalled" có thể báo nhầm khi mạng chậm một nhịp: chỉ coi là lỗi nếu 4 giây không chạy tiếp (bộ canh bên dưới)
      videoEl.onstalled = () => { stillSince = Math.min(stillSince, performance.now()); };
      unmuteBtn.onclick = (e) => { e.stopPropagation(); unmute(); };
      videoLayer.onclick = (e) => { if (!e.target.closest('#skipBtn')) unmute(); };
      skipBtn.onclick = (e) => { e.stopPropagation(); finish('skip'); };
      skipT = setTimeout(() => { skipBtn.hidden = false; }, CONFIG.VIDEO.SKIP_AFTER_MS);
      // canh lỗi: 4 giây không chạy được (không tải, đứng hình) -> phương án thay thế
      watch = setInterval(() => {
        if (done) return;
        if (document.hidden) { stillSince = performance.now(); return; } // tab ẩn: trình duyệt có thể tạm dừng, không tính
        const t = videoEl.currentTime;
        if (t !== lastTime) { lastTime = t; stillSince = performance.now(); return; }
        if (performance.now() - stillSince > CONFIG.VIDEO.FAIL_MS) fail(videoEl.readyState < 2 ? 'timeout' : 'stalled');
      }, 250);

      if (this.failed || videoEl.networkState === 3 /* NETWORK_NO_SOURCE */) { try { videoEl.load(); } catch (e) { /* */ } } // thử tải lại
      videoEl.preload = 'auto';
      try { if (videoEl.currentTime > 0) videoEl.currentTime = 0; } catch (e) { /* */ }
      videoEl.muted = !withSound;
      let p;
      try { p = videoEl.play(); } catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).then(() => {
        if (done) return;
        if (videoEl.muted) unmuteBtn.hidden = false;
        track(withSound ? 'intro_replay' : 'intro_autoplay', { muted: videoEl.muted });
      }).catch((err) => {
        if (done) return;
        const name = err && err.name;
        if (name === 'NotAllowedError' && !videoEl.muted) {
          // bị chặn phát có tiếng -> phát không tiếng + nút "Chạm để nghe"
          videoEl.muted = true;
          videoEl.play().then(() => { if (!done) unmuteBtn.hidden = false; }).catch(() => fail('blocked'));
        } else if (name === 'AbortError') {
          /* nguồn đang tải lại: để bộ canh 4 giây xử lý */
        } else fail(name === 'NotAllowedError' ? 'autoplay_blocked' : (name || 'play_error'));
      });
    }
  };

  /** Vào giao diện game sau intro (hoặc ngay lập tức nếu đã xem intro hôm nay) */
  function enterGame(opts = {}) {
    if (pendingDuel) return show('duel', { instant: true });
    if (urlCode) return openEntry(true);
    show('box', Object.assign({ instant: true, popIn: true }, opts));
  }
  /** Mở hộp quà mới (nút "Mở quà lượt nữa", nhập mã, trang chủ…). Lượt bị trừ khi hộp bật nắp. */
  function startRound() {
    if (playsLeft() <= 0) { show('out'); return; }
    result = null;
    show('box', { popIn: true });
  }

  // Hộp quà bí mật: chạm 3 lần, mỗi lần rung mạnh hơn, lần 3 bật nắp + cracker bay lên
  const Box = {
    taps: 0, opening: false,
    reset() {
      this.taps = 0; this.opening = false;
      $('#giftBox').classList.remove('shake-1', 'shake-2', 'is-open');
      $('#boxStage').classList.remove('is-open');
      $('#boxText').innerHTML = 'Chạm để mở quà<br>của ông Noel';
      $$('#tapDots i').forEach((d) => d.classList.remove('on'));
    }
  };
  onEnter.box = (opts = {}) => {
    updatePlays();
    Box.reset();
    const st = $('#boxStage');
    if (opts.popIn && !reduceMotion) {
      // hộp quà "bung" ra như vừa nổ từ cracker của ông Noel
      st.classList.remove('pop-in'); void st.offsetWidth; st.classList.add('pop-in');
      setTimeout(() => st.classList.remove('pop-in'), 1000);
    }
  };
  $('#replayIntroBtn').addEventListener('click', () => {
    Intro.play({ withSound: true, onDone: () => show('box', { instant: true, popIn: true }) });
  });
  $('#giftBox').addEventListener('click', () => {
    if (Intro.active || Box.opening || current !== 'box') return;
    if (Box.taps === 0 && playsLeft() <= 0) { show('out'); return; }
    Sound.start();
    const g = $('#giftBox'), n = ++Box.taps;
    $$('#tapDots i').forEach((d, i) => d.classList.toggle('on', i < n));
    track('box_tap', { tap: n });
    if (n < CONFIG.BOX_TAPS) {
      g.classList.remove('shake-1', 'shake-2'); void g.offsetWidth; // chạy lại hiệu ứng rung
      g.classList.add('shake-' + Math.min(n, 2));
      vibrate(15 * n); Sound.beat(n / CONFIG.BOX_TAPS);
      $('#boxText').innerHTML = n === 1 ? 'Chạm thêm lần nữa!' : 'Một lần nữa thôi!';
      return;
    }
    if (!consumePlay()) { show('out'); return; } // trừ 1 lượt khi hộp bật nắp
    if (state.roundDay !== todayStr()) { state.roundDay = todayStr(); state.roundsToday = 0; }
    state.roundsToday++; save(); // lượt thứ mấy trong ngày -> kiểu kéo
    result = null;
    Box.opening = true;
    track('box_open', { taps: n, plays_left: playsLeft() });
    g.classList.remove('shake-1', 'shake-2');
    g.classList.add('is-open'); $('#boxStage').classList.add('is-open');
    $('#boxText').innerHTML = 'Ho ho ho! Cracker đây!';
    Sound.click(); Sound.bells(0.05); vibrate([30, 40, 60]);
    setTimeout(() => startPull('normal'), reduceMotion ? 500 : 1500);
  });

  /* =======================================================
     10. MỞ QUÀ
     ======================================================= */
  let result = null; // kết quả lượt gần nhất
  function rollGifts(force) {
    const prize = weightedPick(CONFIG.PRIZES);
    result = {
      force,
      bar: pickPreferNew(CONFIG.BARS, state.coll.bars),
      joke: nextJoke(),
      chal: pick(CONFIG.CHALLENGES),
      prize,
      code: null // mã voucher chỉ cấp sau khi xác thực số điện thoại (màn Nhận quà)
    };
    assignCollection(result); // + 1 khung Santa Card và 1 vị cho Bộ sưu tập
  }

  /** SVG thanh KitKat (classic đỏ / MILO xanh) */
  function barSVG(id) {
    const milo = id === 'milo';
    const body = milo ? '#1E6B3A' : '#BC1222';
    const dark = milo ? '#134a27' : '#8e0c19';
    const zig = (x, dir) => { let d = `M${x} 6`; for (let y = 6; y < 54; y += 6) d += ` L${x + dir * 5} ${y + 3} L${x} ${y + 6}`; return d + ` L${x - dir * 6} 54 L${x - dir * 6} 6Z`; };
    return `<svg viewBox="0 0 120 60" role="img" aria-label="${milo ? 'KitKat MILO' : 'KitKat'}">
      <path d="${zig(8, -1)}" fill="${dark}"/><path d="${zig(112, 1)}" fill="${dark}"/>
      <rect x="8" y="6" width="104" height="48" rx="3" fill="${body}"/>
      <rect x="8" y="8" width="104" height="10" fill="#fff" opacity=".12"/>
      <ellipse cx="${milo ? 50 : 60}" cy="30" rx="30" ry="16" fill="${milo ? '#BC1222' : '#fff'}" stroke="${milo ? '#fff' : body}" stroke-width="2"/>
      <text x="${milo ? 50 : 60}" y="36" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="17" fill="${milo ? '#fff' : '#BC1222'}" transform="skewX(-8)" style="transform-box:fill-box;transform-origin:center">KitKat</text>
      ${milo ? '<rect x="82" y="20" width="26" height="20" rx="4" fill="#E8B04B"/><text x="95" y="34" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="10" fill="#134a27">MILO</text>' : ''}
    </svg>`;
  }

  let flipTimers = [];
  onEnter.gifts = (opts = {}) => {
    loadCardAssets(); // tải trước ảnh khung Santa Card
    if (opts.replay === false) { refreshPrize(); renderCollNote(); updatePlays(); return; } // quay lại từ màn khác: giữ nguyên thẻ đã lật
    if (!result) rollGifts(null);
    renderCollNote();
    const r = result;
    flipTimers.forEach(clearTimeout); flipTimers = [];
    $$('.flip').forEach((f) => f.classList.remove('is-open'));
    $('#prizeBox').classList.remove('is-on');
    updateSpinCards();
    $('#barArt').innerHTML = barSVG(r.bar.id);
    $('#barName').textContent = r.bar.name;
    $('#barText').textContent = r.bar.text;
    $('#jokeText').textContent = r.joke;
    $('#chalText').textContent = r.chal;
    const won = !!r.prize.prefix;
    refreshPrize();
    // lật lần lượt, cách nhau 0.4s
    ['#flipBar', '#flipJoke', '#flipChal'].forEach((id, i) => {
      flipTimers.push(setTimeout(() => { $(id).classList.add('is-open'); Sound.click(); }, 350 + i * 400));
    });
    flipTimers.push(setTimeout(() => {
      $('#prizeBox').classList.add('is-on');
      if (won) { Sound.bells(0); vibrate(40); }
    }, 350 + 3 * 400 + 200));
    track('gift_reveal', { bar: r.bar.id, prize: r.prize.id, force: r.force });
  };
  /** Cập nhật dòng quà: trúng voucher -> nút "Nhận quà" (cần xác thực SĐT); đã nhận -> hiện mã */
  function refreshPrize() {
    const r = result; if (!r) return;
    const won = !!r.prize.prefix;
    $('#prizeTitle').textContent = won ? '🎁 Bạn trúng: ' + r.prize.label : '🎄 ' + r.prize.label;
    $('#prizeCodeRow').hidden = !r.code;
    $('#claimBtn').hidden = !won || !!r.code;
    $('#prizeNote').textContent = won && !r.code ? 'Xác thực số điện thoại qua Zalo để nhận mã voucher.' : '';
    if (r.code) { $('#prizeCode').textContent = r.code; $('#saveCodeBtn').textContent = 'Copy mã'; }
  }
  $('#claimBtn').addEventListener('click', () => show('claim'));
  // Filter TikTok (link tạm, gắn UTM)
  $('#filterBtn').href = utmUrl(CONFIG.FILTER_LINK, 'tiktok_filter', 'gift_screen');
  $('#filterBtn').addEventListener('click', (e) => {
    track('filter_click', { href: $('#filterBtn').getAttribute('href') });
    if (CONFIG.FILTER_LINK === '#') { e.preventDefault(); toast('Filter TikTok “Noel … be like” sẽ ra mắt sớm 🎬'); }
  });
  $('#saveCodeBtn').addEventListener('click', async () => {
    if (!result || !result.code) return;
    // [BACKEND] lưu voucher vào tài khoản người dùng
    if (!state.vouchers.some((v) => v.code === result.code)) {
      state.vouchers.push({ code: result.code, label: result.prize.label, at: Date.now() });
      save();
    }
    const copied = await copyText(result.code);
    $('#saveCodeBtn').textContent = 'Đã copy ✓';
    toast(copied ? 'Đã copy mã voucher (mã đã nằm trong Ví quà) 🎉' : 'Mã đã nằm trong Ví quà 🎉');
  });
  $('#againBtn').addEventListener('click', () => (playsLeft() > 0 ? show('entry') : show('out')));

  // Đồng hồ nghỉ 4 phút (tuỳ chọn)
  const BreakTimer = {
    end: 0, iv: 0,
    start() {
      this.end = Date.now() + CONFIG.CHALLENGE_SECONDS * 1000;
      clearInterval(this.iv); this.iv = setInterval(() => this.tick(), 250); this.tick();
      $('#breakTimer').hidden = false; app.classList.add('has-timer');
      $('#timerBtn').textContent = 'Dừng hẹn giờ'; $('#timerBtn').classList.add('is-on');
    },
    stop(msg) {
      clearInterval(this.iv); this.end = 0;
      $('#breakTimer').hidden = true; app.classList.remove('has-timer');
      $('#timerBtn').textContent = 'Bấm giờ nghỉ 4:00'; $('#timerBtn').classList.remove('is-on');
      if (msg) toast(msg, 3500);
    },
    tick() {
      const left = Math.max(0, Math.ceil((this.end - Date.now()) / 1000));
      $('#breakTimer').textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (left <= 0) { Sound.bells(0); vibrate([200, 100, 200]); this.stop('Hết 4 phút nghỉ! Quay lại học thôi 📚'); }
    }
  };
  $('#timerBtn').addEventListener('click', () => (BreakTimer.end ? BreakTimer.stop('Đã tắt hẹn giờ') : BreakTimer.start()));
  $('#breakTimer').addEventListener('click', () => BreakTimer.stop('Đã tắt hẹn giờ'));

  /* =======================================================
     11. SANTA CARD – story 9:16 (1080x1920) dựng từ ảnh khung
     Thứ tự vẽ: ảnh người chơi (cắt theo ô bo góc) → ảnh khung (ô ảnh đã khoét trong suốt,
     nên ông Noel trong khung nằm ĐÈ lên mép ảnh) → lớp chữ.
     ======================================================= */
  const CW = 1080, CH = 1920;
  const DEBUG = /[?&]debug=1/.test(location.search); // ?debug=1: hiện ô ảnh, ô joke, vùng an toàn, số thứ tự quả châu
  const imgCache = {};
  function loadImg(src) {
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    return imgCache[src];
  }
  const frameImgs = {};
  let logoImg = null, stickerImg = null;
  let assetsReady = null;
  function loadCardAssets() {
    if (!assetsReady) {
      assetsReady = Promise.all([
        ...CONFIG.FRAMES.map((f) => loadImg(f.file).then((im) => { frameImgs[f.id] = im; })),
        loadImg('assets/img/kitkat-logo-onred.png').then((im) => { logoImg = im; }),
        loadImg('assets/img/cracker-sticker.png').then((im) => { stickerImg = im; })
      ]);
    }
    return assetsReady;
  }
  let fontsReady = null;
  function ensureFonts() {
    if (!fontsReady) {
      fontsReady = document.fonts && document.fonts.load
        ? Promise.race([
            Promise.all(['800 60px "Baloo 2"', '700 40px "Baloo 2"', '600 40px "Be Vietnam Pro"', '700 40px "Be Vietnam Pro"'].map((f) => document.fonts.load(f, 'Noel ạễ'))),
            new Promise((r) => setTimeout(r, 2500))
          ]).catch(() => {})
        : Promise.resolve();
    }
    return fontsReady;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wrapLines(ctx, text, maxW) {
    const words = text.split(' '), lines = []; let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  /** Logo dự phòng nếu chưa tải được ảnh logo */
  function drawLogoFallback(ctx, x, y, w) {
    const h = w * 0.62;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2);
    ctx.fillStyle = '#BC1222'; ctx.strokeStyle = '#FBF4EC'; ctx.lineWidth = w * 0.06;
    ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${w * 0.3}px "Baloo 2", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('KitKat', 0, w * 0.02);
    ctx.restore();
  }
  function drawLogo(ctx, x, y, w) {
    if (logoImg) ctx.drawImage(logoImg, x, y, w, (w * logoImg.height) / logoImg.width);
    else drawLogoFallback(ctx, x, y, w);
  }
  /** Chữ có viền + bóng đỏ đậm */
  function strokeText(ctx, text, x, y, fill) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14; ctx.strokeStyle = '#8e0c19';
    ctx.shadowColor = 'rgba(80,0,10,.55)'; ctx.shadowOffsetY = 6; ctx.shadowBlur = 0;
    ctx.strokeText(text, x, y);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = fill; ctx.fillText(text, x, y);
  }

  /**
   * Vẽ Santa Card. o: { scale, frame, quoteLabel, quote, photo, tf:{x,y,z}, preview }
   */
  function renderCard(ctx, o) {
    const F = o.frame, P = F.photo, J = F.joke;
    const safeTop = CH * CONFIG.SAFE_TOP, safeBottom = CH * (1 - CONFIG.SAFE_BOTTOM);
    ctx.save();
    ctx.setTransform(o.scale, 0, 0, o.scale, 0, 0);
    ctx.fillStyle = '#BC1222'; ctx.fillRect(0, 0, CW, CH);

    // 1. ảnh người chơi, cắt theo ô bo góc
    ctx.save();
    rr(ctx, P.x, P.y, P.w, P.h, P.radius); ctx.clip();
    ctx.fillStyle = '#FBF4EC'; ctx.fillRect(P.x, P.y, P.w, P.h);
    if (o.photo) {
      const iw = o.photo.width, ih = o.photo.height;
      const s = Math.max(P.w / iw, P.h / ih) * o.tf.z, dw = iw * s, dh = ih * s;
      ctx.drawImage(o.photo, P.x + P.w / 2 - dw / 2 + o.tf.x, P.y + P.h / 2 - dh / 2 + o.tf.y, dw, dh);
    }
    ctx.restore();

    // 2. ảnh khung đè lên (ô ảnh trong suốt)
    const fi = frameImgs[F.id];
    if (fi) ctx.drawImage(fi, 0, 0, CW, CH);

    // 2b. sticker cracker thật (ảnh có sẵn viền trắng + bóng đổ), nằm trên ảnh khung.
    //     Giữ đúng tỷ lệ ảnh, không đổi màu. Các sticker sau sticker đầu che cracker AI vẽ trong khung.
    if (stickerImg) {
      (F.sticker || []).forEach((st) => {
        const h = (st.w * stickerImg.height) / stickerImg.width;
        ctx.save();
        ctx.translate(st.x, st.y); ctx.rotate((st.rot * Math.PI) / 180);
        ctx.drawImage(stickerImg, -st.w / 2, -h / 2, st.w, h);
        if (DEBUG) { ctx.lineWidth = 4; ctx.strokeStyle = '#ff00ff'; ctx.strokeRect(-st.w / 2, -h / 2, st.w, h); }
        ctx.restore();
      });
    }

    // nút "Thêm ảnh" khi chưa có ảnh (chỉ hiện ở bản xem trước)
    if (!o.photo && o.preview) {
      const bw = 520, bh = 96, bx = P.x + P.w / 2 - bw / 2, by = P.y + P.h * 0.32;
      ctx.fillStyle = '#BC1222'; rr(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
      ctx.fillStyle = '#FBF4EC'; ctx.font = '700 40px "Be Vietnam Pro", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('📷 Thêm ảnh của bạn', bx + bw / 2, by + bh / 2 + 2);
    }

    // 3. lớp chữ
    ctx.textBaseline = 'alphabetic';
    if (!F.baked) {
      // logo + tên chiến dịch (bắt đầu dưới vùng an toàn 8%)
      const logoW = 190, logoY = safeTop;
      drawLogo(ctx, 78, logoY, logoW);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f6d58b'; ctx.font = '800 34px "Baloo 2", sans-serif';
      ctx.fillText('XMAS CRACKER', CW - 80, logoY + 48);
      ctx.fillStyle = 'rgba(251,244,236,.9)'; ctx.font = '600 25px "Be Vietnam Pro", sans-serif';
      ctx.fillText('Santa Card · Noel Bẻ Lái', CW - 80, logoY + 86);
      // tiêu đề: tự co cỡ chữ cho vừa khoảng trống giữa logo và ô ảnh
      const top = logoY + 128, room = P.y - 18 - top;
      const k = clamp(room / 165, 0.62, 1.15);
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.round(92 * k)}px "Baloo 2", sans-serif`;
      strokeText(ctx, F.title, CW / 2, top + 78 * k, F.titleColor);
      ctx.font = `800 ${Math.round(66 * k)}px "Baloo 2", sans-serif`;
      strokeText(ctx, 'be like…', CW / 2, top + 150 * k, F.accent);
    }

    // ô Santa's Joke / thử thách (nền kem đã có trong ảnh khung)
    const padX = 40, labelH = F.baked ? 78 : 52; // khung in sẵn nhãn: chữ bắt đầu thấp hơn
    if (!F.baked) {
      ctx.textAlign = 'left'; ctx.fillStyle = '#BC1222'; ctx.font = '800 30px "Baloo 2", sans-serif';
      ctx.fillText(o.quoteLabel, J.x + padX, J.y + 46);
    } else if (o.quoteLabel !== "SANTA'S JOKE") {
      // khung in sẵn nhãn SANTA'S JOKE: khi in thử thách thì phủ nhãn mới lên
      ctx.fillStyle = '#FBF4EC'; ctx.fillRect(J.x + 24, J.y + 14, 330, 44);
      ctx.textAlign = 'left'; ctx.fillStyle = '#BC1222'; ctx.font = '800 30px "Baloo 2", sans-serif';
      ctx.fillText(o.quoteLabel, J.x + padX, J.y + 48);
    }
    let fs = 40, lines;
    const maxW = J.w - padX * 2, availH = J.h - labelH - 14;
    do { // co chữ tới khi vừa ô (nhỏ nhất 22px)
      fs -= 2;
      ctx.font = `600 ${fs}px "Be Vietnam Pro", sans-serif`;
      lines = wrapLines(ctx, '“' + o.quote + '”', maxW);
    } while (fs > 22 && lines.length * fs * 1.28 > availH);
    ctx.fillStyle = '#3A1C14'; ctx.textAlign = 'left';
    lines.forEach((l, i) => ctx.fillText(l, J.x + padX, J.y + labelH + 12 + fs * (0.95 + i * 1.28)));

    // sticker logo KitKat nhỏ ở góc trên phải ô ảnh
    ctx.save();
    ctx.translate(P.x + P.w - 70, P.y + 40); ctx.rotate(0.21);
    ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    drawLogo(ctx, -80, -50, 160);
    ctx.restore();

    if (!F.baked) {
      // slogan + hashtag dưới ô joke, không vượt vùng an toàn 10% dưới
      const tagY = Math.min(J.y + J.h + 72, safeBottom - 60);
      ctx.textAlign = 'center';
      ctx.font = '800 50px "Baloo 2", sans-serif';
      ctx.shadowColor = 'rgba(80,0,10,.5)'; ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#FBF4EC'; ctx.fillText(CONFIG.TAGLINE, CW / 2, tagY);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#E8B04B'; ctx.font = '700 32px "Be Vietnam Pro", sans-serif';
      ctx.fillText(CONFIG.HASHTAGS, CW / 2, tagY + 52);
    }

    if (DEBUG) {
      ctx.lineWidth = 4; ctx.setLineDash([16, 10]);
      ctx.strokeStyle = '#00e5ff'; ctx.strokeRect(P.x, P.y, P.w, P.h);
      ctx.strokeStyle = '#7CFF00'; ctx.strokeRect(J.x, J.y, J.w, J.h);
      ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,0,255,.18)';
      ctx.fillRect(0, 0, CW, safeTop); ctx.fillRect(0, safeBottom, CW, CH - safeBottom);
    }
    ctx.restore();
  }

  // Trạng thái trình tạo thiệp
  const Card = {
    frameIdx: 0, quoteType: 'joke', photo: null, tf: { x: 0, y: 0, z: 1 }, joke: '',
    opts(scale, preview) {
      const r = result || { joke: this.joke || CONFIG.JOKES[0], chal: CONFIG.CHALLENGES[0], bar: CONFIG.BARS[0] };
      const isJoke = this.quoteType === 'joke';
      return {
        scale, preview,
        frame: CONFIG.FRAMES[this.frameIdx],
        quoteLabel: isJoke ? "SANTA'S JOKE" : 'BREAK CHALLENGE',
        quote: isJoke ? r.joke : r.chal,
        photo: this.photo,
        tf: this.tf
      };
    },
    draw() {
      const cv = $('#cardCanvas'), s = 0.5;
      cv.width = CW * s; cv.height = CH * s;
      renderCard(cv.getContext('2d'), this.opts(s, true));
    },
    queued: false,
    redraw() { if (this.queued) return; this.queued = true; requestAnimationFrame(() => { this.queued = false; this.draw(); }); },
    async exportCanvas() {
      await Promise.all([ensureFonts(), loadCardAssets()]);
      const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
      renderCard(cv.getContext('2d'), this.opts(1, false));
      return cv;
    }
  };
  (function buildFrameChips() {
    $('#frameChips').innerHTML = CONFIG.FRAMES.map((f, i) =>
      `<button type="button" class="chip-btn${i ? '' : ' is-on'}${f.exclusive ? ' chip-btn--gold' : ''}" role="radio" aria-checked="${!i}" data-frame="${i}"><span class="chip-lbl">${f.exclusive ? '✨ ' : ''}${esc(f.title)} be like…</span></button>`).join('');
    $('#frameChips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-frame]'); if (!b) return;
      if (CONFIG.FRAMES[+b.dataset.frame].exclusive && !state.goldFrame) { // khung độc quyền đang khoá
        toast('🔒 Quay giải lớn để mở khoá khung “Noel vàng” 🎡'); track('locked_frame_click', { frame: CONFIG.FRAMES[+b.dataset.frame].id }); return;
      }
      Card.frameIdx = +b.dataset.frame;
      Card.tf = { x: 0, y: 0, z: 1 }; // ô ảnh mỗi khung khác nhau -> căn lại ảnh
      $$('#frameChips .chip-btn').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-checked', String(x === b)); });
      track('card_frame_select', { frame: CONFIG.FRAMES[Card.frameIdx].id });
      Card.redraw();
    });
  })();
  function bindSeg(attr, fn) {
    $$(`[data-${attr}]`).forEach((b) => b.addEventListener('click', () => {
      $$(`[data-${attr}]`).forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-checked', String(x === b)); });
      fn(b.dataset[attr]); Card.redraw();
    }));
  }
  bindSeg('quote', (v) => { Card.quoteType = v; });
  // "🎲 Đổi câu khác": đổi Santa's Joke in trên thiệp (đang chọn "Thử thách" thì chuyển về Santa's Joke)
  $('#jokeShuffleBtn').addEventListener('click', () => {
    const j = nextJoke();
    if (result) { result.joke = j; $('#jokeText').textContent = j; } else Card.joke = j;
    if (Card.quoteType !== 'joke') $('[data-quote="joke"]').click(); // bindSeg tự vẽ lại
    else Card.redraw();
    Sound.click();
  });

  /* Ảnh người chơi: 2 nút dùng chung 1 hàm xử lý
     - #photoLib  "Chọn từ thư viện": accept="image/*", KHÔNG có capture -> điện thoại mở thư viện ảnh
     - #photoCam  "Chụp selfie"     : accept="image/*" capture="user" -> mở camera trước */
  function setPhotoMsg(text, type) {
    const m = $('#photoMsg'); m.textContent = text || ''; m.className = 'form-msg photo-msg' + (type ? ' is-' + type : '');
  }
  function setPhotoBusy(on) { $$('.pick-btn').forEach((b) => b.classList.toggle('is-busy', on)); }
  function handlePhotoFile(file) {
    setPhotoMsg('');
    if (!file) return;
    if (file.type && !/^image\//i.test(file.type)) {
      const msg = 'Tệp này không phải ảnh. Hãy chọn một tấm ảnh (JPG, PNG…).';
      setPhotoMsg(msg, 'err'); toast(msg); return;
    }
    let url;
    try { url = URL.createObjectURL(file); } catch (err) { setPhotoMsg('Không mở được ảnh này, thử ảnh khác nhé.', 'err'); return; }
    const img = new Image();
    let finished = false;
    setPhotoBusy(true); setPhotoMsg('Đang tải ảnh…');
    const finish = (errMsg) => {
      if (finished) return; finished = true;
      clearTimeout(timer); URL.revokeObjectURL(url); setPhotoBusy(false);
      if (errMsg) { setPhotoMsg(errMsg, 'err'); toast(errMsg, 3600); } else setPhotoMsg('');
    };
    // không bao giờ treo màn hình: quá 15 giây chưa đọc xong thì báo lỗi
    const timer = setTimeout(() => finish('Ảnh tải quá lâu. Thử ảnh khác hoặc chụp selfie nhé.'), 15000);
    img.onload = () => {
      if (finished) return;
      try {
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) throw new Error('empty');
        // thu nhỏ ảnh lớn cho nhẹ máy
        const max = 1600, k = Math.min(1, max / Math.max(w, h));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        const cx = c.getContext('2d');
        if (!cx) throw new Error('no-ctx');
        cx.drawImage(img, 0, 0, c.width, c.height);
        Card.photo = c; Card.tf = { x: 0, y: 0, z: 1 };
        finish();
        Card.redraw();
        toast('Kéo để chỉnh vị trí, chụm 2 ngón để zoom 👌');
      } catch (err) {
        finish('Ảnh này quá lớn hoặc bị lỗi, thử ảnh khác nhé.');
      }
    };
    img.onerror = () => finish('Không đọc được ảnh này (có thể là định dạng HEIC/RAW). Hãy chọn ảnh JPG/PNG hoặc chụp selfie nhé.');
    img.src = url;
  }
  ['#photoLib', '#photoCam'].forEach((sel) => {
    $(sel).addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      handlePhotoFile(f);
      e.target.value = ''; // reset: chọn lại đúng ảnh cũ vẫn chạy
    });
  });
  // chạm vào ô ảnh trống trên thiệp -> mở thư viện ảnh
  const openPhotoLibrary = () => $('#photoLib').click();

  // Kéo / zoom 2 ngón trên canvas (ảnh di chuyển trong đúng ô ảnh)
  (function bindGestures() {
    const cv = $('#cardCanvas');
    const pts = new Map();
    let last = null;
    const unit = () => CW / cv.clientWidth; // đổi px màn hình -> px thiết kế
    const snapshot = () => {
      const arr = [...pts.values()];
      if (arr.length === 1) return { x: arr[0].x, y: arr[0].y, d: 0 };
      const [a, b] = arr; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    // Chưa có ảnh: mở thư viện ở sự kiện "click" (iOS chỉ cho mở hộp chọn tệp từ một cú chạm hoàn chỉnh, không phải pointerdown)
    cv.addEventListener('click', () => { if (!Card.photo) openPhotoLibrary(); });
    cv.addEventListener('pointerdown', (e) => {
      if (!Card.photo) return;
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = snapshot();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId) || !Card.photo) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const now = snapshot(), u = unit();
      Card.tf.x += (now.x - last.x) * u; Card.tf.y += (now.y - last.y) * u;
      if (pts.size > 1 && last.d > 0 && now.d > 0) Card.tf.z = clamp(Card.tf.z * (now.d / last.d), 1, 5);
      last = now; Card.redraw();
    });
    const end = (e) => { pts.delete(e.pointerId); last = pts.size ? snapshot() : null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', (e) => {
      if (!Card.photo) return; e.preventDefault();
      Card.tf.z = clamp(Card.tf.z * (e.deltaY < 0 ? 1.08 : 0.92), 1, 5); Card.redraw();
    }, { passive: false });
  })();

  function setCardFrame(idx) {
    Card.frameIdx = idx; Card.tf = { x: 0, y: 0, z: 1 };
    $$('#frameChips .chip-btn').forEach((x) => { const on = +x.dataset.frame === idx; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', String(on)); });
  }
  onEnter.card = async () => {
    $$('#frameChips .chip-btn').forEach((x) => {
      const f = CONFIG.FRAMES[+x.dataset.frame]; if (!f.exclusive) return;
      const locked = !state.goldFrame;
      x.classList.toggle('is-locked', locked); x.setAttribute('aria-disabled', String(locked));
      x.querySelector('.chip-lbl').textContent = locked ? '🔒 ' + f.title + ' – Quay giải lớn để mở khoá' : '✨ ' + f.title + ' be like…';
    });
    if (CONFIG.FRAMES[Card.frameIdx].exclusive && !state.goldFrame) setCardFrame(0);
    // khung được gán cho lượt này là khung mặc định (người chơi vẫn đổi được)
    if (result && result.frameId && Card.assignedFor !== result) {
      Card.assignedFor = result;
      const i = CONFIG.FRAMES.findIndex((f) => f.id === result.frameId);
      if (i >= 0) setCardFrame(i);
    }
    Card.draw(); // vẽ ngay (chữ dự phòng), rồi vẽ lại khi ảnh khung + font sẵn sàng
    await Promise.all([ensureFonts(), loadCardAssets()]);
    Card.draw();
  };

  /* =======================================================
     12. CHIA SẺ
     ======================================================= */
  // hung: đã treo lên Cây thông TRÊN MÁY (gallery). pub: trạng thái đăng công khai của thiệp hiện tại
  //   { cardId, state: 'idle' | 'loading' | 'done' | 'error', msg, serverId } – mỗi thiệp mới có pub riêng
  const Share = { blob: null, file: null, url: '', cardId: '', thumb: '', hung: false, pub: null };
  function caption() {
    return CONFIG.CAPTION.replace('{cap}', CONFIG.FRAMES[Card.frameIdx].cap).replace('{link}', siteLink());
  }
  $('#makeCardBtn').addEventListener('click', async () => {
    const btn = $('#makeCardBtn'); btn.disabled = true; btn.textContent = 'Đang tạo thiệp…';
    try {
      const cv = await Card.exportCanvas();
      const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
      if (Share.url) URL.revokeObjectURL(Share.url);
      Share.blob = blob; Share.url = URL.createObjectURL(blob);
      try { Share.file = new File([blob], 'santa-card-noel.png', { type: 'image/png' }); } catch (e) { Share.file = null; }
      // ảnh thu nhỏ để treo lên cây (JPEG cho nhẹ localStorage)
      const t = document.createElement('canvas'), k = 0.4;
      t.width = cv.width * k; t.height = cv.height * k;
      t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height);
      Share.thumb = t.toDataURL('image/jpeg', 0.72);
      Share.cardId = 'c' + Date.now().toString(36);
      // ảnh JPEG 540px để upload lên cây chung (nhẹ, đủ nét khi xem lớn)
      const u = document.createElement('canvas'), k2 = 0.5;
      u.width = cv.width * k2; u.height = cv.height * k2;
      u.getContext('2d').drawImage(cv, 0, 0, u.width, u.height);
      Share.upload = await new Promise((r) => u.toBlob(r, 'image/jpeg', 0.82));
      Share.hung = false;
      Share.pub = { cardId: Share.cardId, state: 'idle', msg: '', serverId: null };
      $('#publicConsent').checked = false; // mặc định KHÔNG đăng công khai, mỗi thiệp hỏi lại
      $('#finalImg').src = Share.url;
      $('#captionBox').value = caption();
      track('card_created', { frame: CONFIG.FRAMES[Card.frameIdx].id, size: '1080x1920', has_photo: !!Card.photo, quote: Card.quoteType });
      show('share');
    } catch (e) {
      console.error(e); toast('Có lỗi khi tạo thiệp, thử lại nhé.');
    } finally { btn.disabled = false; btn.textContent = 'Xong, tạo thiệp!'; }
  });
  onEnter.share = (opts = {}) => {
    const done = state.lastShareDay === todayStr();
    $('#shareBonusHint').textContent = done
      ? 'Hôm nay bạn đã nhận lượt chia sẻ rồi. Chia sẻ vẫn lưu thiệp lên Cây thông trên máy bạn 🎄'
      : 'Đăng Story để nhận +1 lượt (1 lần/ngày). Thiệp luôn được lưu lên Cây thông trên máy bạn 🎄';
    $('#pubName').value = state.name || '';
    renderPublic();
    if (opts.replay === false) return; // quay lại từ Tường Santa Card: giữ nguyên trạng thái nút
    $('#shareBtn').textContent = 'Đăng Story';
    delete $('#shareBtn').dataset.next;
    $('#storySteps').hidden = true;
  };
  function download() {
    if (!Share.url) return;
    const a = document.createElement('a'); a.href = Share.url; a.download = 'santa-card-noel.png';
    document.body.appendChild(a); a.click(); a.remove();
  }
  $('#downloadBtn').addEventListener('click', () => { download(); track('share_click', { method: 'download' }); toast('Đã tải ảnh về máy 📥'); });
  $('#shareBtn').addEventListener('click', async () => {
    if (Share.hung && $('#shareBtn').dataset.next === 'tree') { show('tree'); return; }
    const text = caption();
    const canFiles = Share.file && navigator.canShare && navigator.canShare({ files: [Share.file] });
    track('share_click', { method: canFiles ? 'web_share_file' : 'fallback' });
    if (canFiles) {
      try {
        await navigator.share({ files: [Share.file], text, title: 'Santa Card của mình' }); // mở bảng chia sẻ của máy -> chọn Instagram/Facebook/TikTok Story
        onShared();
      } catch (e) {
        if (e && e.name === 'AbortError') return; // người dùng huỷ
        fallbackShare(text);
      }
    } else fallbackShare(text);
  });
  async function fallbackShare(text) {
    download();
    const ok = await copyText(text);
    $('#storySteps').hidden = false;
    toast(ok ? 'Đã lưu ảnh + copy caption 📋' : 'Đã lưu ảnh. Copy caption bên trên nhé!', 3200);
    onShared();
  }
  function onShared() {
    let msg = '';
    if (state.lastShareDay !== todayStr()) {
      state.lastShareDay = todayStr(); addPlays(CONFIG.SHARE_BONUS);
      msg = `+${CONFIG.SHARE_BONUS} lượt! `;
    }
    hangLocal();
    // CHỈ đăng công khai khi người chơi đã tick ô đồng ý
    const wantPublic = Api.online && $('#publicConsent').checked;
    if (wantPublic) publishCard();
    const pub = Share.pub;
    setTimeout(() => {
      const st = pub && pub.state;
      toast(msg + (!wantPublic ? 'Thiệp đã lưu lên Cây thông trên máy bạn (chưa đăng công khai) 🎄'
        : st === 'done' ? 'Thiệp đã lên Cây thông chung, mọi người đều xem được 🎄'
        : st === 'error' ? 'Thiệp đã lưu trên máy bạn, nhưng chưa treo được lên Cây thông chung.'
        : 'Thiệp đã lưu trên máy bạn, đang treo lên Cây thông chung…'), 3200);
    }, 1200);
    $('#shareBtn').textContent = 'Xem Cây thông Break';
    $('#shareBtn').dataset.next = 'tree';
  }

  /** Treo thiệp lên Cây thông TRÊN MÁY (localStorage). Mỗi thiệp chỉ 1 lần. */
  function hangLocal() {
    if (Share.hung || !Share.cardId) return;
    gallery.push({ id: Share.cardId, img: Share.thumb, frame: CONFIG.FRAMES[Card.frameIdx].id, at: Date.now() });
    if (gallery.length > CONFIG.GALLERY_MAX) gallery = gallery.slice(-CONFIG.GALLERY_MAX);
    saveGallery();
    Share.hung = true; newBaubleId = Share.cardId;
  }

  /** Đăng thiệp công khai lên Cây thông chung + Tường Santa Card.
      Chỉ chạy khi đã tick ô đồng ý; đang tải hoặc đã xong thì bỏ qua (không tải trùng). */
  async function publishCard() {
    const pub = Share.pub;
    if (!Api.online || !pub || !Share.upload) return;
    if (!$('#publicConsent').checked) { renderPublic('Tick ô đồng ý ở trên trước khi treo thiệp nhé.'); return; }
    if (pub.state === 'loading' || pub.state === 'done') return;
    hangLocal(); // thiệp công khai cũng nằm trên cây trên máy
    pub.state = 'loading'; pub.msg = ''; renderPublic();
    const name = ($('#pubName').value || '').trim().slice(0, 20);
    if (name !== state.name) { state.name = name; save(); }
    try {
      const row = await Api.uploadCard(Share.upload, {
        player_id: state.pid, nickname: name || null, frame: CONFIG.FRAMES[Card.frameIdx].id,
        quote_type: Card.quoteType, bar: (result && result.bar.id) || 'classic', client_ref: pub.cardId
      });
      pub.state = 'done'; pub.serverId = row.id;
      const g = gallery.find((x) => x.id === pub.cardId);
      if (g) { g.serverId = row.id; saveGallery(); }
      if (Share.pub === pub && current === 'share') toast('Thiệp đã lên Cây thông chung 🎄 Mọi người mở link đều xem được!', 3200);
    } catch (err) {
      console.warn('Chưa treo được thiệp lên cây chung', err);
      pub.state = 'error'; pub.msg = publishErrMsg(err); pub.retry = err.reason !== 'limit';
    }
    if (Share.pub === pub) renderPublic();
  }
  function isNetErr(err) { return !navigator.onLine || !!(err && (err.name === 'AbortError' || err.name === 'TypeError')); }
  function publishErrMsg(err) {
    const r = err && err.reason;
    if (r === 'limit') return 'Hôm nay bạn đã treo nhiều thiệp rồi, mai treo tiếp nhé! Thiệp vẫn lưu trên máy bạn.';
    if (r === 'schema') return 'Cây thông chung chưa sẵn sàng (máy chủ cần cập nhật). Thiệp vẫn lưu trên máy bạn.';
    if (isNetErr(err)) return 'Mất kết nối mạng. Thiệp vẫn lưu trên máy bạn, có mạng thì bấm “Thử lại”.';
    return 'Chưa treo được thiệp lên Cây thông chung. Thiệp vẫn lưu trên máy bạn, bấm “Thử lại” nhé.';
  }
  /** Ô đồng ý + nút treo + dòng trạng thái ở màn chia sẻ */
  function renderPublic(note) {
    const pub = Share.pub || { state: 'idle' };
    const box = $('#publicBox'), consent = $('#publicConsent'), btn = $('#publishBtn'), st = $('#publicStatus');
    const setSt = (t, type) => { st.textContent = t || ''; st.className = 'form-msg pub-status' + (type ? ' is-' + type : ''); };
    box.classList.toggle('is-offline', !Api.online);
    if (!Api.online) {
      consent.disabled = true; btn.hidden = true; $('#pubName').disabled = true;
      setSt('Chưa bật máy chủ (Supabase) nên chưa đăng công khai được: thiệp chỉ lưu trên máy bạn.');
      return;
    }
    const busy = pub.state === 'loading', done = pub.state === 'done';
    consent.disabled = busy || done;
    $('#pubName').disabled = busy || done;
    btn.hidden = done || (pub.state === 'error' && pub.retry === false);
    btn.disabled = busy || !consent.checked;
    btn.querySelector('.bi').textContent = busy ? '⏳' : pub.state === 'error' ? '🔁' : '🎄';
    btn.querySelector('.pub-lbl').textContent = busy ? 'Đang treo thiệp…' : pub.state === 'error' ? 'Thử lại' : 'Treo lên Cây thông chung';
    btn.setAttribute('aria-busy', String(busy));
    if (busy) setSt('Đang tải thiệp lên Cây thông chung…');
    else if (done) setSt('✓ Đã treo lên Cây thông chung. Ai mở link web cũng xem được thiệp này.', 'ok');
    else if (pub.state === 'error') setSt(pub.msg, 'err');
    else setSt(note || (consent.checked ? '' : 'Chưa tick: thiệp chỉ lưu trên máy bạn, không ai khác thấy.'), note ? 'err' : '');
  }
  $('#publicConsent').addEventListener('change', () => renderPublic());
  $('#publishBtn').addEventListener('click', () => { Sound.click(); publishCard(); });
  $('#pubName').addEventListener('change', () => { state.name = ($('#pubName').value || '').trim().slice(0, 20); save(); });

  /* =======================================================
     13. CÂY THÔNG BREAK
     Nền tree-off.jpg, tree-on.jpg chồng lên với opacity = tiến độ (số quả châu / 10.000).
     Quả châu = Santa Card thu nhỏ, đặt theo CONFIG.ORNAMENT_SLOTS.
     ======================================================= */
  // 12 Santa Card mẫu để cây không trống (ảnh vẽ bằng emoji)
  const SAMPLES = [
    { name: 'Minh Anh', e: '📚', bg: '#f4c2c2', f: 0 }, { name: 'Huy', e: '💻', bg: '#bfe3c9', f: 1 },
    { name: 'Thảo Vy', e: '🎧', bg: '#ffe2a8', f: 2 }, { name: 'Khoa', e: '🦌', bg: '#c9dcf5', f: 3 },
    { name: 'Ngọc', e: '☕', bg: '#e8d3c0', f: 0 }, { name: 'Bảo', e: '😎', bg: '#ffd1dc', f: 1 },
    { name: 'Linh', e: '🎄', bg: '#d4f0d0', f: 3 }, { name: 'Tú', e: '🛌', bg: '#e3dcf7', f: 2 },
    { name: 'Quân', e: '📝', bg: '#fff0b8', f: 0 }, { name: 'Hà My', e: '🍫', bg: '#f7d6c4', f: 3 },
    { name: 'Đạt', e: '⏰', bg: '#cfe8f0', f: 1 }, { name: 'Trang', e: '⛄', bg: '#e0f0ff', f: 2 }
  ];
  let sampleImgs = null, newBaubleId = null;
  function emojiPhoto(e, bg) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 600;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 600, 600);
    x.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 18; i++) { x.beginPath(); x.arc((i * 97) % 600, (i * 151) % 600, 10 + (i % 3) * 6, 0, 6.283); x.fill(); }
    x.font = '320px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(e, 300, 320);
    return c;
  }
  function sampleCard(s, scale) {
    const c = document.createElement('canvas'); c.width = CW * scale; c.height = CH * scale;
    renderCard(c.getContext('2d'), {
      scale, frame: CONFIG.FRAMES[s.f], quoteLabel: "SANTA'S JOKE",
      quote: CONFIG.JOKES[SAMPLES.indexOf(s) % CONFIG.JOKES.length],
      photo: emojiPhoto(s.e, s.bg), tf: { x: 0, y: 0, z: 1 }
    });
    return c.toDataURL('image/jpeg', 0.8);
  }

  let community = [], communityCount = null, communityErr = '', treePoll = 0;
  async function fetchCommunity() {
    if (!Api.online) return false;
    try {
      // 40 quả châu: ưu tiên thiệp thật (của bạn + mọi người), thiếu mới thêm thiệp mẫu
      const [rows, n] = await Promise.all([Api.listCards(CONFIG.ORNAMENT_SLOTS.length), Api.treeCount()]);
      const myIds = new Set(gallery.map((g) => g.serverId).filter(Boolean));
      community = (rows || []).filter((r) => !myIds.has(r.id)).map((r) => ({
        img: Api.publicUrl(r.image_path), mine: false, id: r.id, at: r.created_at,
        title: 'Santa Card của ' + (r.nickname || 'một bạn chơi')
      }));
      communityCount = Number(n) || 0;
      communityErr = '';
      return true;
    } catch (e) {
      console.warn('Không tải được cây chung', e);
      communityErr = e && e.reason === 'schema' ? 'Cây thông chung chưa sẵn sàng (máy chủ cần cập nhật)'
        : isNetErr(e) ? 'Mất kết nối mạng, chưa tải được thiệp của mọi người' : 'Chưa tải được thiệp của mọi người';
      return false;
    }
  }
  onEnter.tree = async () => {
    track('tree_view', { mine: gallery.length });
    await Promise.all([ensureFonts(), loadCardAssets()]);
    if (current !== 'tree') return;
    renderTree();
    clearInterval(treePoll);
    if (Api.online) {
      fetchCommunity().then(() => { if (current === 'tree') renderTree(); });
      // tự làm mới mỗi 30 giây khi đang xem cây
      treePoll = setInterval(() => {
        if (current !== 'tree') return clearInterval(treePoll);
        fetchCommunity().then((ok) => { if (ok && current === 'tree') renderTree(); });
      }, 30000);
    }
  };
  function renderTree() {
    if (!sampleImgs) sampleImgs = SAMPLES.map((s) => sampleCard(s, 0.22));
    const mine = gallery.slice().reverse().slice(0, 10);
    const unsynced = gallery.filter((g) => !g.serverId).length;
    const count = Api.online && communityCount != null
      ? CONFIG.TREE_BASE_COUNT + communityCount + unsynced
      : CONFIG.TREE_BASE_COUNT + SAMPLES.length + gallery.length;
    const progress = Math.min(1, count / CONFIG.TREE_GOAL);
    $('#treeMode').textContent = Api.online
      ? (communityErr ? communityErr + ' · đang hiện thiệp trên máy bạn và thiệp mẫu'
        : communityCount == null ? 'Đang tải quả châu của mọi người…' : 'Cây chung của mọi người chơi · tự cập nhật 30 giây/lần')
      : 'Chế độ offline: cây gồm thiệp mẫu và thiệp trên máy bạn';
    $('#treeCount').textContent = count.toLocaleString('vi-VN');
    // đèn sáng dần theo tiến độ
    requestAnimationFrame(() => {
      $('#treeMeter').style.width = progress * 100 + '%';
      $('#treeOn').style.opacity = progress.toFixed(3);
    });
    $('#twinkles').innerHTML = progress > CONFIG.TREE_PROGRESS_LIGHTS
      ? CONFIG.TWINKLES.map((t, i) => `<i style="left:${t.x}%;top:${t.y}%;--d:${(i % 5) * 0.37}s"></i>`).join('')
      : '';
    const items = [
      ...mine.map((g) => ({ img: g.img, mine: true, id: g.id, title: 'Santa Card của bạn' })),
      ...community,
      ...SAMPLES.map((s, i) => ({ img: sampleImgs[i], mine: false, id: 's' + i, title: `Thiệp mẫu · ${s.name}`, s }))
    ].slice(0, CONFIG.ORNAMENT_SLOTS.length);
    // trải đều quả châu trên cây: dùng thứ tự xen kẽ các vị trí
    const order = spreadOrder(CONFIG.ORNAMENT_SLOTS.length);
    const slots = DEBUG ? CONFIG.ORNAMENT_SLOTS.map((_, i) => i) : order.slice(0, items.length);
    $('#baubles').innerHTML = slots.map((slotIdx, k) => {
      const it = items[k], p = CONFIG.ORNAMENT_SLOTS[slotIdx];
      const inner = it ? `<img src="${esc(it.img)}" alt="">` : '';
      const label = DEBUG ? `<span class="slot-n">${slotIdx}</span>` : '';
      return `<button type="button" class="bauble${it && it.mine ? ' is-mine' : ''}${it && it.id === newBaubleId ? ' is-new' : ''}" style="left:${p.x}%;top:${p.y}%;--d:${(k % 5) * 0.4}s" data-k="${k}" aria-label="${esc(it ? it.title : 'Vị trí ' + slotIdx)}">${inner}${label}</button>`;
    }).join('');
    $('#baubles').onclick = (e) => {
      const b = e.target.closest('.bauble'); if (!b) return;
      const it = items[+b.dataset.k]; if (!it) return;
      const big = it.s ? sampleCard(it.s, 0.45) : it.img;
      const note = it.s ? '<p class="hint">Thiệp mẫu do chương trình tạo sẵn, không phải của người chơi thật.</p>'
        : it.mine ? `<p class="hint">${g2pub(it.id) ? 'Đã đăng trên Cây thông chung.' : 'Chỉ lưu trên máy bạn, chưa đăng công khai.'}</p>`
        : it.at ? `<p class="hint">Đăng ${esc(timeAgo(it.at).toLowerCase())}</p>` : '';
      openModal(`<h3 id="modalTitle">${esc(it.title)}</h3><img src="${esc(big)}" alt="${esc(it.title)}">${note}`);
    };
    if (!Api.online || communityCount != null) newBaubleId = null;
  }
  const g2pub = (id) => { const g = gallery.find((x) => x.id === id); return !!(g && g.serverId); };
  /** "Vừa xong", "5 phút trước", "3 giờ trước", hoặc ngày giờ */
  function timeAgo(t) {
    const d = typeof t === 'number' ? new Date(t) : new Date(String(t).replace(/(\.\d{3})\d+/, '$1')); // Safari cũ không đọc được 6 chữ số phần giây
    if (isNaN(d)) return '';
    const s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return 'Vừa xong';
    if (s < 3600) return Math.floor(s / 60) + ' phút trước';
    if (s < 86400) return Math.floor(s / 3600) + ' giờ trước';
    return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  }

  /* =======================================================
     13b. TƯỜNG SANTA CARD – thiệp mọi người đã đồng ý đăng công khai, mới nhất trước.
     Mỗi lần tải 20 thiệp; "Xem thêm" dùng con trỏ (created_at, id) của thiệp cuối -> không trùng, không sót.
     Chưa cấu hình Supabase: chỉ hiện thiệp trên máy này.
     ======================================================= */
  const WALL_PAGE = 20;
  const Wall = { items: [], cursor: null, done: false, loading: false, err: '', token: 0 };
  onEnter.wall = () => loadWall(true);
  async function loadWall(reset) {
    if (reset) {
      Wall.token++; Wall.items = []; Wall.cursor = null; Wall.done = false; Wall.loading = false; Wall.err = '';
      $('#wallGrid').innerHTML = '';
    }
    if (!Api.online) { renderWallLocal(); return; }
    if (Wall.loading || Wall.done) return;
    const tk = Wall.token;
    Wall.loading = true; Wall.err = ''; renderWallStatus();
    try {
      const rows = await Api.listCards(WALL_PAGE, Wall.cursor);
      if (tk !== Wall.token) return;
      const have = new Set(Wall.items.map((x) => x.id));
      const fresh = (rows || []).filter((r) => r && r.id && r.image_path && !have.has(r.id));
      Wall.items.push(...fresh);
      if (rows.length) { const last = rows[rows.length - 1]; Wall.cursor = { at: last.created_at, id: last.id }; }
      Wall.done = rows.length < WALL_PAGE;
      $('#wallGrid').insertAdjacentHTML('beforeend', fresh.map(wallTile).join(''));
    } catch (e) {
      if (tk !== Wall.token) return;
      console.warn('Không tải được Tường Santa Card', e);
      Wall.err = e && e.reason === 'schema' ? 'Tường Santa Card chưa sẵn sàng (máy chủ cần cập nhật database).'
        : isNetErr(e) ? 'Mất kết nối mạng, chưa tải được thiệp.' : 'Chưa tải được thiệp, thử lại nhé.';
    } finally {
      if (tk === Wall.token) { Wall.loading = false; renderWallStatus(); }
    }
  }
  function wallTile(r) {
    const name = r.nickname || 'Ẩn danh', mine = gallery.some((g) => g.serverId === r.id);
    return `<button type="button" class="wall-item" data-wid="${esc(r.id)}">
      <span class="wall-pic"><img src="${esc(Api.publicUrl(r.image_path))}" alt="Santa Card của ${esc(name)}" loading="lazy" decoding="async" width="540" height="960"></span>
      <span class="wall-meta"><b>${esc(name)}</b>${mine ? '<i class="wall-mine">Của bạn</i>' : ''}<small><time datetime="${esc(r.created_at)}">${esc(timeAgo(r.created_at))}</time></small></span>
    </button>`;
  }
  function renderWallStatus() {
    const st = $('#wallStatus'), more = $('#wallMore'), n = Wall.items.length;
    $('#wallSub').textContent = 'Santa Card mọi người đã treo lên Cây thông chung · mới nhất trước';
    let html = '';
    if (Wall.loading && !n) html = '<p class="wall-msg"><span class="spinner" aria-hidden="true"></span>Đang tải thiệp…</p>';
    else if (Wall.err) html = `<p class="wall-msg is-err">${esc(Wall.err)}</p><button class="btn-sub" type="button" id="wallRetry"><span class="bi" aria-hidden="true">🔁</span><span>Thử lại</span></button>`;
    else if (!n && Wall.done) html = '<p class="wall-msg">Chưa có Santa Card nào trên Tường. Tạo thiệp và tick “Treo thiệp lên Cây thông chung” để là người đầu tiên nhé! 🎄</p>';
    st.innerHTML = html;
    more.hidden = !n || Wall.done || !!Wall.err;
    more.disabled = Wall.loading;
    more.querySelector('.more-lbl').textContent = Wall.loading ? 'Đang tải…' : 'Xem thêm';
  }
  /** Chưa cấu hình Supabase: chỉ hiện thiệp trên máy này */
  function renderWallLocal() {
    $('#wallSub').textContent = 'Chưa cấu hình máy chủ (Supabase) nên Tường chỉ hiện Santa Card trên máy bạn, người khác không xem được.';
    const mine = gallery.slice().reverse();
    $('#wallGrid').innerHTML = mine.map((g) => `<button type="button" class="wall-item" data-local="${esc(g.id)}">
      <span class="wall-pic"><img src="${esc(g.img)}" alt="Santa Card của bạn" loading="lazy" decoding="async"></span>
      <span class="wall-meta"><b>${esc(state.name || 'Bạn')}</b><i class="wall-mine">Trên máy này</i><small>${esc(timeAgo(g.at))}</small></span>
    </button>`).join('');
    $('#wallStatus').innerHTML = mine.length ? '' : '<p class="wall-msg">Bạn chưa có Santa Card nào. Tạo thiệp rồi chia sẻ để lưu thiệp nhé!</p>';
    $('#wallMore').hidden = true;
  }
  $('#wallMore').addEventListener('click', () => loadWall(false));
  $('#wallStatus').addEventListener('click', (e) => { if (e.target.closest('#wallRetry')) loadWall(!Wall.items.length); });
  $('#wallGrid').addEventListener('click', (e) => {
    const b = e.target.closest('.wall-item'); if (!b) return;
    let title, src, note;
    if (b.dataset.local) {
      const g = gallery.find((x) => x.id === b.dataset.local); if (!g) return;
      title = 'Santa Card của bạn'; src = g.img; note = 'Chỉ lưu trên máy này.';
    } else {
      const r = Wall.items.find((x) => x.id === b.dataset.wid); if (!r) return;
      title = 'Santa Card của ' + (r.nickname || 'Ẩn danh'); src = Api.publicUrl(r.image_path); note = 'Đăng ' + timeAgo(r.created_at).toLowerCase();
    }
    openModal(`<h3 id="modalTitle">${esc(title)}</h3><img src="${esc(src)}" alt="${esc(title)}"><p class="hint">${esc(note)}</p>`);
  });
  // ảnh lỗi (thiệp vừa bị xoá, mất mạng) -> ô trống có chữ thay vì biểu tượng ảnh vỡ
  $('#wallGrid').addEventListener('error', (e) => {
    const it = e.target.closest && e.target.closest('.wall-item'); if (it) it.classList.add('is-broken');
  }, true);
  /** Thứ tự đặt quả châu: nhảy cóc qua các vị trí để ít quả vẫn phủ đều cây */
  function spreadOrder(n) {
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const step = [7, 11, 13, 3, 1].find((x) => gcd(x, n) === 1); // bước nguyên tố cùng nhau với n -> đi hết mọi vị trí
    const out = [];
    for (let i = 0, k = 0; i < n; i++, k = (k + step) % n) out.push(k);
    return out;
  }

  /* =======================================================
     14. KÉO VỚI BẠN (thách đấu qua link ?duel=)
     ======================================================= */
  function openDuelModal(force) {
    openModal(`
      <h3 id="modalTitle">Thách bạn kéo 🤝</h3>
      <p>Lực kéo của bạn: <b>${force}</b>. Gửi link cho bạn bè, ai kéo mạnh hơn sẽ giữ <b>nửa có quà</b>! Cả hai cùng được +1 lượt.</p>
      <input type="text" id="duelName" maxlength="20" placeholder="Tên của bạn (VD: Quang)" value="${esc(state.name)}" aria-label="Tên của bạn">
      <div id="duelLinkBox"></div>
      <button class="btn btn--primary" type="button" id="duelSend">Gửi lời thách</button>`);
    $('#duelSend').addEventListener('click', async () => {
      const name = ($('#duelName').value || '').trim().slice(0, 20) || 'Một người bạn';
      state.name = name;
      const id = randCode(8);
      const link = siteLink() + '?duel=' + b64enc({ n: name, f: force, id });
      let bonus = '';
      if (state.lastDuelDay !== todayStr()) { state.lastDuelDay = todayStr(); addPlays(CONFIG.DUEL_BONUS); bonus = ` +${CONFIG.DUEL_BONUS} lượt!`; }
      save();
      track('duel_create', { force });
      if (Api.online) Api.createDuel({ id, creator_id: state.pid, creator_name: name, creator_force: force }).catch(() => {});
      $('#duelLinkBox').innerHTML = `<p class="link-box">${esc(link)}</p>`;
      const text = `${name} vừa kéo cracker được ${force} lực 💪 Bạn kéo hơn được không?`;
      if (navigator.share) {
        try { await navigator.share({ title: 'Kéo cracker cùng Noel Bẻ Lái', text, url: link }); toast('Đã gửi lời thách!' + bonus); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const ok = await copyText(text + ' ' + link);
      toast((ok ? 'Đã copy link thách đấu, gửi cho bạn nhé!' : 'Copy link bên trên để gửi bạn nhé!') + bonus, 3200);
    });
  }
  // Lượt mở quà bằng video không có lực kéo -> kéo thử 1 lần (không trừ lượt) để lấy lực rồi mới thách
  $('#duelBtn').addEventListener('click', () => (result && result.force != null ? openDuelModal(result.force) : startPull('challenge')));

  onEnter.duel = () => {
    if (!pendingDuel) return show('home');
    $('#duelFromName').textContent = pendingDuel.n;
    $('#duelMsg').innerHTML = `${esc(pendingDuel.n)} vừa kéo được <b>${pendingDuel.f}</b> lực, bạn kéo hơn được không?`;
  };
  $('#acceptDuelBtn').addEventListener('click', () => { track('duel_play', { target: pendingDuel && pendingDuel.f }); startPull('duel'); });

  /** Nửa cracker (ảnh thật cracker-right.png) + quà rơi ra nếu thắng */
  function halfGiftHTML(win) {
    return `<img class="hg-half" src="assets/img/cracker-right.png" alt="Nửa cracker KitKat" width="500" height="324">` +
      `<span class="hg-gift" aria-hidden="true">${win ? '🎁' : '💨'}</span>`;
  }
  let lastDuelForce = 50;
  function showDuelResult(myForce) {
    const d = pendingDuel || { n: 'Bạn bè', f: 50, id: '' };
    lastDuelForce = myForce;
    show('duelResult');
    $('#drNameA').textContent = d.n; $('#drForceA').textContent = d.f; $('#drForceB').textContent = myForce;
    const win = myForce > d.f, tie = myForce === d.f;
    $('#halfGift').innerHTML = halfGiftHTML(win || tie);
    $('#drTitle').textContent = win ? 'Bạn giữ nửa có quà! 🎁' : tie ? 'Hoà! Cả hai cùng có quà 🎁' : `${d.n} giữ nửa có quà rồi 😅`;
    let sub = win ? `Bạn kéo mạnh hơn ${d.n} ${myForce - d.f} lực. Đúng chất tuần lộc!` : tie ? 'Hai bạn kéo đều tay như một đội!' : 'Không sao, nghỉ chút rồi phục thù nhé.';
    if (!state.duelsPlayed.includes(d.id)) {
      state.duelsPlayed.push(d.id || 'x' + Date.now()); addPlays(CONFIG.DUEL_BONUS);
      sub += ` Bạn được +${CONFIG.DUEL_BONUS} lượt chơi.`;
    }
    $('#drSub').textContent = sub;
    if (win || tie) { Sound.bells(0); Confetti.burst(app.clientWidth / 2, app.clientHeight * 0.4, 90); }
    if (Api.online && d.id) {
      Api.playDuel({ p_id: d.id, p_player: state.pid, p_name: state.name || 'Bạn bè', p_force: myForce, p_creator_name: d.n, p_creator_force: d.f }).catch(() => {});
    }
    pendingDuel = null; cleanUrl(); $('#duelBanner').hidden = true;
    track('duel_play', { result: win ? 'win' : tie ? 'tie' : 'lose', my_force: myForce, their_force: d.f });
  }
  $('#drNextBtn').addEventListener('click', () => (playsLeft() > 0 ? show('entry') : show('out')));
  $('#drRematchBtn').addEventListener('click', () => openDuelModal(lastDuelForce));

  /* =======================================================
     15. HẾT LƯỢT – nút mua cracker (link tạm + UTM)
     ======================================================= */
  function utmUrl(base, content, medium) {
    const q = new URLSearchParams(Object.assign({}, CONFIG.UTM, medium ? { utm_medium: medium } : {}, { utm_content: content })).toString();
    return base + (base.includes('?') ? '&' : '?') + q;
  }
  $('#buyRow').innerHTML = CONFIG.BUY_LINKS.map((b) =>
    `<a class="buy-btn" href="${esc(utmUrl(b.url, b.id))}" data-buy="${b.id}" target="_blank" rel="noopener"><img src="assets/img/cracker.png" alt="" width="1000" height="324" loading="lazy">${esc(b.name)}<small>${esc(CONFIG.PRICE)}</small></a>`).join('');
  $('#buyRow').addEventListener('click', (e) => {
    const a = e.target.closest('[data-buy]'); if (!a) return;
    track('buy_click', { store: a.dataset.buy, href: a.getAttribute('href') });
    if (a.getAttribute('href').startsWith('#')) { e.preventDefault(); toast('Link mua hàng sẽ được cập nhật sớm 🛒'); }
  });

  /* =======================================================
     15a. NHẬN VOUCHER: số điện thoại + OTP "gửi qua Zalo" (GIẢ LẬP)
     Chơi tự do không cần đăng ký, chỉ kiểm soát phần thưởng:
       - mỗi số điện thoại tối đa 1 voucher/ngày
       - hạn mức CONFIG.VOUCHER_DAILY_LIMIT voucher/ngày (hết vẫn cho chơi)
     !!! BẢN THẬT: phải chuyển gửi/kiểm tra OTP (Zalo ZNS), hạn mức voucher và kiểm tra mã cracker
         sang MÁY CHỦ. Mọi kiểm tra ở trình duyệt đều có thể bị qua mặt.
         Khi bật Supabase, hạn mức + 1 số/1 ngày đã được kiểm tra ở hàm claim_voucher (OTP vẫn giả lập).
     ======================================================= */
  const Claim = { step: 'phone', phone: '', hash: '' };
  function normPhone(v) {
    let d = String(v).replace(/\D/g, '');
    if (d.startsWith('84')) d = '0' + d.slice(2);
    return /^0[35789]\d{8}$/.test(d) ? d : null;
  }
  async function hashPhone(p) {
    // chỉ lưu/gửi mã băm của số điện thoại, không lưu số thật
    try {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kkc-xmas:' + p));
      return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 2166136261; for (const c of 'kkc-xmas:' + p) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
      return 'f' + (h >>> 0).toString(16);
    }
  }
  function localLeft() {
    if (state.voucherDay !== todayStr()) { state.voucherDay = todayStr(); state.voucherIssued = 0; save(); }
    return Math.max(0, CONFIG.VOUCHER_DAILY_LIMIT - state.voucherIssued);
  }
  async function vouchersLeft() {
    if (Api.online) { try { const n = await Api.vouchersLeft(); if (Number.isFinite(+n)) return +n; } catch (e) { /* dùng số trên máy */ } }
    return localLeft();
  }
  function claimStep(step) {
    Claim.step = step;
    $('#phoneForm').hidden = step !== 'phone';
    $('#otpForm').hidden = step !== 'otp';
    $('#claimDone').hidden = step !== 'done';
    $('#claimBtnMain').textContent = { phone: 'Gửi mã qua Zalo', otp: 'Xác nhận & nhận quà', done: 'Tạo Santa Card của mình', soldout: 'Quay lại mở quà' }[step];
  }
  const setMsg = (id, t, type) => { const m = $(id); m.textContent = t; m.className = 'form-msg' + (type ? ' is-' + type : ''); };
  onEnter.claim = async () => {
    if (!result || !result.prize.prefix) return show('gifts', { replay: false });
    $('#claimPrize').textContent = result.prize.label;
    setMsg('#phoneMsg', ''); setMsg('#otpMsg', '');
    $('#otpInput').value = '';
    if (result.code) { $('#claimCode').textContent = result.code; claimStep('done'); return; }
    claimStep('phone');
    $('#claimLeft').textContent = 'Đang kiểm tra số voucher còn lại…';
    const left = await vouchersLeft();
    $('#claimLeft').textContent = left > 0 ? `Còn ${left.toLocaleString('vi-VN')} voucher hôm nay` : 'Hôm nay đã phát hết voucher';
    if (left <= 0) { claimStep('soldout'); setMsg('#phoneMsg', 'Hôm nay đã phát hết voucher. Bạn vẫn chơi tiếp được, mai quay lại nhận quà nhé!', 'err'); }
  };
  $('#phoneForm').addEventListener('submit', (e) => { e.preventDefault(); $('#claimBtnMain').click(); });
  $('#otpForm').addEventListener('submit', (e) => { e.preventDefault(); $('#claimBtnMain').click(); });
  $('#otpInput').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); setMsg('#otpMsg', ''); });
  $('#changePhoneBtn').addEventListener('click', () => { claimStep('phone'); $('#phoneInput').focus(); });
  $('#claimBtnMain').addEventListener('click', async () => {
    const btn = $('#claimBtnMain');
    if (Claim.step === 'soldout') return show('gifts', { replay: false });
    if (Claim.step === 'done') return show('card');
    if (Claim.step === 'phone') {
      const phone = normPhone($('#phoneInput').value);
      if (!phone) return setMsg('#phoneMsg', 'Số điện thoại chưa đúng (10 số, VD: 0901234567).', 'err');
      Claim.phone = phone; Claim.hash = await hashPhone(phone);
      if (state.claims[Claim.hash] === todayStr()) return setMsg('#phoneMsg', 'Số này đã nhận 1 voucher hôm nay rồi. Mai quay lại nhé!', 'err');
      // [BACKEND] bản thật: gọi máy chủ gửi OTP qua Zalo ZNS
      $('#otpPhone').textContent = phone.slice(0, 3) + '****' + phone.slice(-3);
      claimStep('otp');
      toast('Đã gửi mã OTP qua Zalo (giả lập) 📩');
      setTimeout(() => $('#otpInput').focus({ preventScroll: true }), 200);
      return;
    }
    // bước OTP
    const otp = $('#otpInput').value.trim();
    if (otp.length !== 6) return setMsg('#otpMsg', 'Nhập đủ 6 số OTP nhé.', 'err');
    if (otp !== CONFIG.OTP_DEMO) return setMsg('#otpMsg', 'Mã OTP không đúng.', 'err');
    track('otp_verified');
    btn.disabled = true;
    const code = result.prize.prefix + '-' + randCode(6); // mã giả lập
    let r = { ok: true };
    if (Api.online) {
      try { r = await Api.claimVoucher({ p_phone_hash: Claim.hash, p_player: state.pid, p_prize: result.prize.id, p_code: code }); }
      catch (e) { r = { ok: false, reason: 'network' }; }
    } else if (localLeft() <= 0) r = { ok: false, reason: 'sold_out' };
    btn.disabled = false;
    if (!r || !r.ok) {
      const why = { phone_used: 'Số này đã nhận 1 voucher hôm nay rồi. Mai quay lại nhé!', sold_out: 'Hôm nay đã phát hết voucher. Bạn vẫn chơi tiếp được nhé!', network: 'Mất kết nối, thử lại sau giây lát.' };
      if (r && r.reason === 'phone_used') { state.claims[Claim.hash] = todayStr(); save(); }
      track('voucher_claim', { ok: false, reason: r && r.reason });
      return setMsg('#otpMsg', why[r && r.reason] || why.network, 'err');
    }
    state.claims[Claim.hash] = todayStr();
    localLeft(); state.voucherIssued++;
    result.code = code;
    state.vouchers.push({ code, label: result.prize.label, at: Date.now() });
    save();
    track('voucher_claim', { ok: true, prize: result.prize.id });
    $('#claimCode').textContent = code;
    if (r.left != null || !Api.online) $('#claimLeft').textContent = `Còn ${(r.left != null ? r.left : localLeft()).toLocaleString('vi-VN')} voucher hôm nay`;
    claimStep('done');
    Sound.bells(0); vibrate([40, 30, 80]);
    refreshPrize();
  });

  /* =======================================================
     15b. BẢNG VÀNG, VÍ QUÀ, HỘP THƯ THÁCH ĐẤU
     ======================================================= */
  $$('[data-start]').forEach((b) => b.addEventListener('click', () => { Sound.start(); track('start_click', { from: current }); goStart(); }));
  function rankRow(name, force, me) {
    return `<li class="${me ? 'is-me' : ''}"><span class="nm">${esc(name)}${me ? ' (bạn)' : ''}</span><b>${force}</b></li>`;
  }
  onEnter.rank = async () => {
    $('#nameInput').value = state.name || '';
    const list = $('#rankList');
    const myBest = state.bestDay === todayStr() ? state.best : 0;
    const localView = () => {
      list.innerHTML = myBest ? rankRow(state.name || 'Bạn', myBest, true) : '<li class="empty">Hôm nay bạn chưa kéo lượt nào.</li>';
    };
    if (!Api.online) {
      localView();
      $('#rankNote').textContent = 'Chế độ offline: bảng chỉ có kết quả trên máy bạn. Bật backend để so với mọi người.';
      return;
    }
    list.innerHTML = '<li class="empty">Đang tải…</li>';
    $('#rankNote').textContent = '';
    try {
      const rows = await Api.leaderboard(state.pid);
      if (current !== 'rank') return;
      list.innerHTML = rows && rows.length
        ? rows.map((r) => rankRow(r.nickname || 'Ẩn danh', r.best, r.is_me)).join('')
        : '<li class="empty">Chưa ai kéo hôm nay. Mở hàng đi!</li>';
      if (myBest && !(rows || []).some((r) => r.is_me)) $('#rankNote').textContent = `Kỷ lục của bạn hôm nay: ${myBest} lực. Kéo mạnh hơn để vào top!`;
    } catch (e) { localView(); $('#rankNote').textContent = 'Không tải được bảng chung, đang hiện kết quả trên máy.'; }
  };
  $('#nameForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.name = $('#nameInput').value.trim().slice(0, 20); save();
    toast(state.name ? `Đã lưu tên “${state.name}”. Áp dụng từ lượt kéo tiếp theo.` : 'Đã xoá tên, bạn sẽ hiện là Ẩn danh.');
  });

  onEnter.me = () => {
    $('#meDot').hidden = true;
    const myBest = state.bestDay === todayStr() ? state.best : 0;
    $('#meStats').innerHTML = `<div><b>${playsLeft()}</b><small>lượt còn lại</small></div><div><b>${myBest || '–'}</b><small>kỷ lục hôm nay</small></div><div><b>${gallery.length}</b><small>Santa Card</small></div>`;
    $('#voucherList').innerHTML = state.vouchers.length
      ? state.vouchers.slice().reverse().map((v) => `<li><div><code>${esc(v.code)}</code><small>${esc(v.label)} · ${new Date(v.at).toLocaleDateString('vi-VN')}</small></div><button class="mini-btn" type="button" data-copy="${esc(v.code)}">Copy</button></li>`).join('')
      : '<li class="empty">Chưa có voucher. Kéo cracker và bấm “Lưu mã” nhé!</li>';
    renderDuelInbox();
  };
  $('#voucherList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    toast((await copyText(b.dataset.copy)) ? 'Đã copy mã ' + b.dataset.copy : 'Không copy được, hãy ghi lại mã nhé.');
  });
  let inbox = [];
  function renderDuelInbox() {
    const ul = $('#duelList');
    if (!Api.online) { ul.innerHTML = '<li class="empty">Bật backend để xem ai đã nhận kèo của bạn.</li>'; return; }
    ul.innerHTML = inbox.length
      ? inbox.map((d) => {
          const win = d.creator_force >= d.challenger_force;
          return `<li><div><b>${esc(d.challenger_name || 'Bạn bè')}</b> kéo ${d.challenger_force} · bạn ${d.creator_force}<small>${new Date(d.played_at).toLocaleString('vi-VN')}</small></div><span class="tag${win ? '' : ' tag--lose'}">${win ? 'Bạn thắng' : 'Bạn thua'}</span></li>`;
        }).join('')
      : '<li class="empty">Chưa ai nhận kèo. Bấm “Thách bạn kéo” sau khi mở quà nhé!</li>';
  }
  /** Kiểm tra ai đã nhận kèo: mỗi trận mới -> người thách +1 lượt */
  async function checkInbox() {
    if (!Api.online) return;
    try {
      inbox = (await Api.myDuels(state.pid)) || [];
      const fresh = inbox.filter((d) => !state.duelsCredited.includes(d.id));
      if (fresh.length) {
        state.duelsCredited.push(...fresh.map((d) => d.id));
        addPlays(CONFIG.DUEL_BONUS * fresh.length);
        const d = fresh[0];
        toast(`${d.challenger_name || 'Bạn bè'} đã nhận kèo: ${d.challenger_force} vs ${d.creator_force} lực. +${CONFIG.DUEL_BONUS * fresh.length} lượt!`, 4200);
        $('#meDot').hidden = false;
      }
      if (current === 'me') renderDuelInbox();
    } catch (e) { /* bỏ qua, thử lại lần sau */ }
  }

  /* =======================================================
     15c. BỘ SƯU TẬP NOEL (lưu trên thiết bị)
     Mỗi lượt gán ngẫu nhiên 1 khung Santa Card (4 khung) + 1 vị KitKat (đỏ / MILO), ưu tiên món chưa có.
     Khung được gán là khung mặc định khi tạo Santa Card. Đủ 6/6 -> huy hiệu "Chuyên gia nghỉ ngơi"
     + 1 lượt quay giải lớn (chỉ 1 lần).
     ======================================================= */
  const BASE_FRAMES = CONFIG.FRAMES.filter((f) => !f.exclusive);
  const COLL_TOTAL = BASE_FRAMES.length + CONFIG.BARS.length;
  const collCount = () => state.coll.frames.length + state.coll.bars.length;
  function pickPreferNew(list, owned) {
    const fresh = list.filter((x) => !owned.includes(x.id));
    return pick(fresh.length ? fresh : list);
  }
  /** Gán món cho lượt vừa chơi, trả về danh sách món mới */
  function assignCollection(r) {
    const frame = pickPreferNew(BASE_FRAMES, state.coll.frames);
    const bar = r.bar; // vị đã chọn trong rollGifts (cũng ưu tiên vị chưa có)
    r.frameId = frame.id;
    const fresh = [];
    if (!state.coll.frames.includes(frame.id)) { state.coll.frames.push(frame.id); fresh.push({ type: 'frame', id: frame.id, name: 'Khung “' + frame.title + '”' }); }
    if (!state.coll.bars.includes(bar.id)) { state.coll.bars.push(bar.id); fresh.push({ type: 'bar', id: bar.id, name: bar.name }); }
    fresh.forEach((it) => track('collection_item', { type: it.type, id: it.id, count: collCount() }));
    track('collection_assign', { frame: frame.id, bar: bar.id, new_items: fresh.length });
    if (fresh.length) state.coll.unseen = true;
    if (collCount() >= COLL_TOTAL && !state.coll.badge) {
      state.coll.badge = true;
      addSpin('collection', state.pid); // +1 lượt quay giải lớn, chỉ 1 lần
      track('collection_complete', { count: collCount() });
      r.collComplete = true;
    }
    save();
    r.newItems = fresh;
    return fresh;
  }
  function renderCollNote() {
    const r = result, el = $('#collNote');
    if (!r || !r.frameId) { el.hidden = true; return; }
    const f = CONFIG.FRAMES.find((x) => x.id === r.frameId);
    const parts = [`Khung “${f.title}”${r.newItems && r.newItems.some((i) => i.id === f.id) ? ' 🆕' : ''}`,
      `${r.bar.name}${r.newItems && r.newItems.some((i) => i.id === r.bar.id) ? ' 🆕' : ''}`];
    el.innerHTML = `🎒 <b>Bộ sưu tập ${collCount()}/${COLL_TOTAL}</b>: ${esc(parts.join(' · '))}` +
      (r.collComplete ? '<br>🏅 Đủ bộ! Bạn nhận huy hiệu + 1 lượt quay giải lớn' : '');
    el.hidden = false;
  }
  $('#collNote').addEventListener('click', () => openPanel('coll'));

  // Nút túi quà (góc trên) + quay lại màn trước
  let backTo = 'box';
  function openPanel(name) {
    if (!['coll', 'grand', 'gclaim', 'wall'].includes(current)) backTo = current;
    show(name);
  }
  // nút vào Tường Santa Card (trang chủ, Cây thông, màn chia sẻ); nút quay lại về đúng màn trước
  document.addEventListener('click', (e) => { if (e.target.closest('[data-wall]')) { Sound.click(); openPanel('wall'); } });
  $('#bagBtn').addEventListener('click', () => { Sound.click(); openPanel('coll'); });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) { Sound.click(); show(backTo, { replay: false }); }
    if (e.target.closest('[data-grand]')) { Sound.click(); openPanel('grand'); }
  });
  function updateBag() {
    $('#bagDot').hidden = !state.coll.unseen && !state.spins.length;
  }

  onEnter.coll = () => {
    state.coll.unseen = false; save(); updateBag();
    $('#collCount').textContent = collCount();
    $('#collTotal').textContent = COLL_TOTAL;
    $('#collFrames').innerHTML = BASE_FRAMES.map((f) => {
      const has = state.coll.frames.includes(f.id);
      return `<div class="coll-item${has ? '' : ' is-locked'}"><div class="coll-art"><img src="${f.file}" alt="" loading="lazy">${has ? '' : '<span class="coll-q">?</span>'}</div><small>${has ? esc(f.title) : '???'}</small></div>`;
    }).join('');
    $('#collBars').innerHTML = CONFIG.BARS.map((b) => {
      const has = state.coll.bars.includes(b.id);
      return `<div class="coll-item${has ? '' : ' is-locked'}"><div class="coll-art coll-art--bar">${barSVG(b.id)}${has ? '' : '<span class="coll-q">?</span>'}</div><small>${has ? esc(b.name) : '???'}</small></div>`;
    }).join('');
    // ô thưởng thêm: khung độc quyền (không tính vào 6/6)
    $('#collBonus').innerHTML = CONFIG.FRAMES.filter((f) => f.exclusive).map((f) => {
      const has = state.goldFrame;
      return `<div class="coll-item coll-item--bonus${has ? '' : ' is-locked'}"><div class="coll-art"><img src="${f.file}" alt="" loading="lazy">${has ? '' : '<span class="coll-q">🔒</span>'}</div>` +
        `<small>${has ? '✨ ' + esc(f.title) : '🔒 ' + esc(f.title) + '<br>Quay giải lớn để mở khoá'}</small></div>`;
    }).join('');
    $('#collBadge').hidden = !state.coll.badge;
    $('#collGold').hidden = !state.goldFrame;
    $('#collSpinBtn').hidden = !state.spins.length;
    $('#collSpinBtn').textContent = `🎡 Quay giải lớn (${state.spins.length} lượt)`;
    track('collection_view', { count: collCount() });
  };

  /* =======================================================
     15d. VÒNG QUAY GIẢI LỚN
     Được quay khi: nhập mã cracker thật hợp lệ (mỗi mã 1 lượt) HOẶC hoàn thành Bộ sưu tập (1 lượt).
     Kết quả được quyết định TRƯỚC khi quay; vòng quay chỉ là hiệu ứng minh hoạ.
     [BẢN THẬT] quay thưởng, đếm số lượng giải và xác thực phải làm trên MÁY CHỦ (hàm grand_spin trong
     supabase/schema.sql). Bản offline đếm trên từng thiết bị nên giới hạn số lượng KHÔNG đúng cho toàn chiến dịch.
     ======================================================= */
  function addSpin(src, ref) {
    if (state.spins.some((s) => s.src === src && s.ref === ref)) return;
    state.spins.push({ src, ref, at: Date.now() });
    save(); updatePlays(); updateBag();
  }
  const dayCap = (p) => Math.ceil(p.max / CONFIG.CAMPAIGN_DAYS);
  /** Bốc thăm trên thiết bị (bản offline). Hết giải / hết suất trong ngày -> tỷ lệ dồn sang giải khuyến khích */
  function grandDrawLocal() {
    const g = state.grandLocal;
    if (g.day !== todayStr()) { g.day = todayStr(); g.today = {}; }
    const r = Math.random(); let acc = 0;
    for (const p of CONFIG.GRAND_PRIZES) {
      if (p.max == null) continue;
      if ((g.total[p.id] || 0) >= p.max || (g.today[p.id] || 0) >= dayCap(p)) continue; // hết giải: bỏ qua
      acc += p.rate;
      if (r < acc) return p;
    }
    return CONFIG.GRAND_PRIZES.find((p) => p.max == null);
  }
  function countLocal(id) {
    const g = state.grandLocal;
    g.total[id] = (g.total[id] || 0) + 1; g.today[id] = (g.today[id] || 0) + 1;
  }

  // Vẽ vòng quay 5 ô (đỏ / kem / xanh thông / vàng / kem)
  (function buildWheel() {
    const n = CONFIG.GRAND_PRIZES.length, R = 96, cols = ['#BC1222', '#FBF4EC', '#1E6B3A', '#E8B04B', '#FBF4EC'];
    const txt = ['#FBF4EC', '#BC1222', '#FBF4EC', '#3A1C14', '#1E6B3A'];
    let svg = '';
    CONFIG.GRAND_PRIZES.forEach((p, i) => {
      const a0 = (i * 360) / n - 90, a1 = ((i + 1) * 360) / n - 90, rad = (d) => (d * Math.PI) / 180;
      const x0 = R * Math.cos(rad(a0)), y0 = R * Math.sin(rad(a0)), x1 = R * Math.cos(rad(a1)), y1 = R * Math.sin(rad(a1));
      svg += `<path d="M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${cols[i % cols.length]}" stroke="#E8B04B" stroke-width="1.5"/>`;
      const mid = (i + 0.5) * (360 / n);
      const lines = p.short.split('|');
      svg += `<g transform="rotate(${mid})"><text text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="10.5" fill="${txt[i % txt.length]}">` +
        lines.map((l, k) => `<tspan x="0" y="${-62 + k * 12}">${esc(l)}</tspan>`).join('') + '</text></g>';
    });
    svg += '<circle r="97" fill="none" stroke="#E8B04B" stroke-width="4"/>';
    for (let i = 0; i < 20; i++) { const a = (i * 18 * Math.PI) / 180; svg += `<circle cx="${(97 * Math.cos(a)).toFixed(1)}" cy="${(97 * Math.sin(a)).toFixed(1)}" r="2.2" fill="#fff6c8"/>`; }
    $('#wheel').innerHTML = svg;
  })();

  const Wheel = { angle: 0, spinning: false };
  onEnter.grand = () => {
    const n = state.spins.length;
    $('#spinCount').textContent = n;
    // 0 lượt: ẩn nút "Quay", hiện khối "Cách nhận lượt quay" (2 thẻ bấm được)
    $('#spinBtn').hidden = !n;
    $('#spinBtn').disabled = !n || Wheel.spinning;
    $('#spinBtn').textContent = 'Quay';
    $('#spinHow').hidden = !!n;
    $('#wheelMsg').textContent = n ? 'Chạm “Quay” (máy tính: click hoặc Space). Kết quả có ngay sau 3 giây!' : 'Bạn đang hết lượt quay. Nhận thêm lượt theo 2 cách dưới đây nhé!';
    $('#howCollCount').textContent = `${collCount()}/${COLL_TOTAL}`;
    const collUsed = state.coll.badge; // đã đủ bộ = đã nhận lượt quay từ Bộ sưu tập (chỉ 1 lần)
    $('#howCollBtn').classList.toggle('is-done', collUsed);
    $('#howCollSub').textContent = collUsed ? '✓ Đã nhận' : 'Đủ bộ = 1 lượt quay';
    renderGrandPending();
  };
  // "Nhập mã cracker": mở màn nhập mã và ô nhập mã
  $('#howCodeBtn').addEventListener('click', () => { Sound.click(); openEntry(true); });
  // "Hoàn thành Bộ sưu tập": mở màn Bộ sưu tập (nút quay lại về màn trước vòng quay)
  $('#howCollBtn').addEventListener('click', () => { Sound.click(); openPanel('coll'); });
  function renderGrandPending() {
    const list = state.grandWins.filter((w) => w.type !== 'bonus' && !w.claimed);
    $('#grandPending').innerHTML = list.length ? '<p>🏆 Giải chưa nhận:</p>' + list.map((w) =>
      `<button type="button" class="mini-btn mini-btn--gold" data-claim-win="${esc(w.wid)}">${esc(w.label)} – Nhận giải</button>`).join('') : '';
  }
  $('#grandPending').addEventListener('click', (e) => {
    const b = e.target.closest('[data-claim-win]'); if (b) openGrandClaim(b.dataset.claimWin);
  });
  document.addEventListener('keydown', (e) => {
    if (current === 'grand' && (e.code === 'Space' || e.key === ' ') && !e.repeat && !$('#spinBtn').disabled && !e.target.closest('button, input, textarea, a')) { e.preventDefault(); spinGrand(); }
  });
  $('#spinBtn').addEventListener('click', () => spinGrand());

  async function spinGrand() {
    if (Wheel.spinning || !state.spins.length) return;
    Wheel.spinning = true; $('#spinBtn').disabled = true;
    Sound.start();
    const spin = state.spins[0];
    track('grand_spin', { source: spin.src });
    // 1) quyết định kết quả TRƯỚC khi quay
    let prize = null, serverId = null;
    if (Api.online) {
      let r = null;
      try { r = await Api.grandSpin({ p_player: state.pid, p_source: spin.src, p_code: spin.src === 'code' ? spin.ref : null }); } catch (err) { r = { ok: false, reason: 'network' }; }
      if (!r || !r.ok) {
        Wheel.spinning = false;
        if (r && (r.reason === 'used' || r.reason === 'invalid')) { state.spins.shift(); save(); updatePlays(); updateBag(); }
        toast(r && r.reason === 'network' ? 'Mất kết nối, thử lại sau giây lát nhé.' : 'Lượt quay này không hợp lệ hoặc đã dùng rồi.');
        onEnter.grand(); return;
      }
      prize = CONFIG.GRAND_PRIZES.find((p) => p.id === r.prize) || CONFIG.GRAND_PRIZES[CONFIG.GRAND_PRIZES.length - 1];
      serverId = r.id;
    } else {
      prize = grandDrawLocal();
      countLocal(prize.id);
    }
    state.spins.shift();
    const win = { wid: 'w' + Date.now().toString(36) + randCode(3), id: prize.id, label: prize.label, type: prize.type, at: Date.now(), claimed: false, serverId };
    state.grandWins.push(win);
    if (prize.type === 'bonus') { addPlays(prize.plays || 0); state.goldFrame = true; win.claimed = true; }
    save(); updatePlays(); updateBag();
    // 2) quay 3 giây rồi dừng đúng ô kết quả
    const n = CONFIG.GRAND_PRIZES.length, idx = CONFIG.GRAND_PRIZES.indexOf(prize), seg = 360 / n;
    const target = 360 - (idx * seg + seg / 2) + rand(-seg * 0.3, seg * 0.3);
    const base = Wheel.angle - (Wheel.angle % 360);
    Wheel.angle = base + 360 * 5 + target;
    const dur = reduceMotion ? 600 : CONFIG.GRAND_SPIN_MS;
    const w = $('#wheel');
    w.style.transition = `transform ${dur}ms cubic-bezier(.15,.75,.12,1)`;
    w.style.transform = `rotate(${Wheel.angle}deg)`;
    let ticks = 0; const tick = setInterval(() => { if (++ticks > 14) clearInterval(tick); Sound.click(); }, dur / 16);
    setTimeout(() => {
      Wheel.spinning = false;
      track('grand_win', { prize: prize.id, source: spin.src });
      Sound.bells(0); vibrate([60, 40, 120]);
      if (!reduceMotion) Confetti.burst(app.clientWidth / 2, app.clientHeight * 0.35, prize.type === 'bonus' ? 120 : 240);
      onEnter.grand();
      showGrandResult(win, prize);
    }, dur + 150);
  }
  function showGrandResult(win, prize) {
    if (prize.type === 'bonus') {
      openModal(`<h3 id="modalTitle">🎁 ${esc(prize.label)}</h3>
        <p>Đã cộng <b>+${prize.plays} lượt chơi</b> và mở khoá khung Santa Card <b>“Noel vàng”</b> (chọn trong màn Tạo Santa Card).</p>
        <button class="btn btn--primary" type="button" data-close-modal>Tuyệt!</button>`);
      return;
    }
    openModal(`<h3 id="modalTitle">🎉 Chúc mừng!</h3>
      <p>Bạn trúng <b>${esc(prize.label)}</b>.</p>
      <p class="hint">${prize.type === 'physical' ? 'Xác thực số điện thoại qua Zalo và nhập địa chỉ để nhận quà.' : 'Xác thực số điện thoại qua Zalo để nhận mã.'}</p>
      <button class="btn btn--primary" type="button" id="goClaimWin">Nhận giải</button>`);
    $('#goClaimWin').addEventListener('click', () => { closeModal(); openGrandClaim(win.wid); });
  }

  // ---- Nhận giải lớn: SĐT -> OTP (giả lập) -> địa chỉ (giải hiện vật) / mã voucher ----
  let gWin = null;
  function openGrandClaim(wid) {
    gWin = state.grandWins.find((w) => w.wid === wid); if (!gWin) return;
    openPanel('gclaim');
  }
  function gcStep(step) {
    ['gcPhoneForm', 'gcOtpForm', 'gcAddrForm', 'gcDone'].forEach((id) => { $('#' + id).hidden = id !== step; });
  }
  onEnter.gclaim = () => {
    if (!gWin) { show('grand'); return; }
    $('#gcPrize').textContent = gWin.label;
    $('#gcType').textContent = gWin.type === 'physical' ? 'Giải hiện vật – giao tận nơi' : 'E-voucher – hiện mã sau khi xác thực';
    ['gcPhoneMsg', 'gcOtpMsg', 'gcAddrMsg'].forEach((id) => { $('#' + id).textContent = ''; });
    if (gWin.claimed) { showGcDone(); return; }
    gcStep(gWin.phoneOk ? (gWin.type === 'physical' ? 'gcAddrForm' : 'gcOtpForm') : 'gcPhoneForm');
  };
  $('#gcPhoneForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const ph = normPhone($('#gcPhone').value);
    if (!ph) { $('#gcPhoneMsg').textContent = 'Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).'; return; }
    gWin.phone = ph;
    $('#gcOtpPhone').textContent = ph.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
    gcStep('gcOtpForm'); $('#gcOtp').value = '';
    setTimeout(() => $('#gcOtp').focus({ preventScroll: true }), 200);
    toast(`Mã OTP (giả lập) đã gửi qua Zalo. Bản demo: ${CONFIG.OTP_DEMO}`, 3500);
  });
  $('#gcOtpForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('#gcOtp').value.trim() !== CONFIG.OTP_DEMO) { $('#gcOtpMsg').textContent = 'Mã OTP chưa đúng, thử lại nhé.'; return; }
    gWin.phoneOk = true; gWin.phoneHash = await hashPhone(gWin.phone); delete gWin.phone; save();
    track('otp_verified', { for: 'grand', prize: gWin.id });
    if (gWin.type === 'physical') { gcStep('gcAddrForm'); return; }
    // voucher: hiện mã sau khi xác thực
    const pfx = (CONFIG.GRAND_PRIZES.find((p) => p.id === gWin.id) || {}).prefix || 'KKC';
    gWin.code = pfx + '-' + randCode(6);
    await finishGrandClaim();
  });
  $('#gcAddrForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#gcName').value.trim(), addr = $('#gcAddr').value.trim();
    if (name.length < 2 || addr.length < 10) { $('#gcAddrMsg').textContent = 'Nhập họ tên và địa chỉ đầy đủ (số nhà, phường/xã, tỉnh/thành) nhé.'; return; }
    gWin.shipName = name; gWin.shipAddr = addr;
    await finishGrandClaim();
  });
  async function finishGrandClaim() {
    if (Api.online && gWin.serverId) {
      Api.grandClaim({ p_id: gWin.serverId, p_player: state.pid, p_phone_hash: gWin.phoneHash, p_name: gWin.shipName || null, p_address: gWin.shipAddr || null, p_code: gWin.code || null }).catch(() => {});
    }
    gWin.claimed = true;
    if (gWin.code && !state.vouchers.some((v) => v.code === gWin.code)) state.vouchers.push({ code: gWin.code, label: gWin.label, at: Date.now() });
    save();
    track('grand_claim', { prize: gWin.id });
    showGcDone();
  }
  function showGcDone() {
    gcStep('gcDone');
    $('#gcDoneText').innerHTML = gWin.type === 'physical'
      ? `Đã ghi nhận địa chỉ nhận <b>${esc(gWin.label)}</b>. Ban tổ chức sẽ gọi xác nhận trước khi giao.`
      : `Mã của bạn: <code>${esc(gWin.code || '')}</code><br><small>Đã lưu vào Ví quà. Mã giả lập cho bản demo.</small>`;
  }

  /* =======================================================
     16. MODAL
     ======================================================= */
  let lastFocus = null;
  function openModal(html) {
    lastFocus = document.activeElement;
    $('#modalBody').innerHTML = html;
    $('#modal').hidden = false;
    setTimeout(() => $('#modalClose').focus(), 50);
  }
  function closeModal() {
    if ($('#modal').hidden) return;
    $('#modal').hidden = true; $('#modalBody').innerHTML = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $('#modalClose').addEventListener('click', closeModal);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-close-modal]')) closeModal(); });
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  /* =======================================================
     17. KHỞI ĐỘNG
     ======================================================= */
  $('#soundBtn').addEventListener('click', () => Sound.toggle());
  renderSoundBtn();
  updatePlays();
  updateBag();
  if (pendingDuel) {
    const b = $('#duelBanner'); b.hidden = false;
    b.textContent = `🎯 ${pendingDuel.n} đang thách bạn kéo cracker (${pendingDuel.f} lực)!`;
  } else if (urlCode) {
    const b = $('#duelBanner'); b.hidden = false; b.textContent = `🎁 Mã cracker ${urlCode} đã sẵn sàng, bấm nút để kích hoạt!`;
  }
  // Âm thanh bắt đầu ở lần chạm đầu tiên bất kỳ (dự phòng, nút chính cũng gọi)
  document.addEventListener('pointerdown', function first(e) {
    if (e.target.closest('#soundBtn')) return; // để nút loa tự xử lý
    Sound.start(); document.removeEventListener('pointerdown', first);
  });
  function layoutFx() { Snow.init(); buildLights(); }
  layoutFx();
  let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(layoutFx, 200); });
  ensureFonts();
  // Mở link: lần đầu trong ngày tự phát intro (không tiếng). Lần sau vào thẳng game, có nút "Xem lại lời chào".
  if (state.introDay !== todayStr()) {
    state.introDay = todayStr(); save();
    Intro.play({ withSound: false, onDone: () => enterGame() });
  } else {
    document.documentElement.classList.remove('intro-boot');
    enterGame({ popIn: false });
  }
  checkInbox();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkInbox(); });
  track('landing_view', { plays_left: playsLeft(), has_code: !!urlCode, has_duel: !!pendingDuel });

  // Mở công cụ test nhanh trong console: KKC.addPlays(5), KKC.reset()
  window.KKC = { state, addPlays, reset() { try { localStorage.removeItem(KEY); localStorage.removeItem(GKEY); } catch (e) { /* */ } location.reload(); } };
})();
