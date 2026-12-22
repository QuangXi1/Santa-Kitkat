/* =========================================================
   api.js – lớp gọi Supabase bằng fetch thuần (không cần SDK, không build).
   Khi chưa cấu hình (config.js trống) thì Api.online = false và game tự chạy offline.
   Mọi hàm đều có thể ném lỗi (mất mạng...) -> game.js luôn bắt lỗi và dùng dữ liệu máy.
   ========================================================= */
window.Api = (function () {
  'use strict';
  const C = window.KKC_CONFIG || {};
  const url = String(C.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(C.SUPABASE_ANON_KEY || '').trim();
  const online = /^https?:\/\/.+/.test(url) && key.length > 20;
  const BUCKET = 'cards';

  async function req(path, opts = {}) {
    if (!online) throw new Error('offline');
    const { method = 'GET', body, headers = {}, token, timeout = 9000, keepalive = false } = opts;
    const isBlob = typeof Blob !== 'undefined' && body instanceof Blob;
    const h = Object.assign({ apikey: key, Authorization: 'Bearer ' + (token || key) },
      body && !isBlob ? { 'Content-Type': 'application/json' } : {}, headers);
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl && setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url + path, {
        method, headers: h, keepalive,
        body: isBlob ? body : body !== undefined ? JSON.stringify(body) : undefined,
        signal: ctrl ? ctrl.signal : undefined
      });
      const text = await res.text();
      if (!res.ok) { const err = new Error(res.status + ' ' + text.slice(0, 200)); err.status = res.status; throw err; }
      return text ? JSON.parse(text) : null;
    } finally { if (timer) clearTimeout(timer); }
  }
  const rpc = (fn, args, token) => req('/rest/v1/rpc/' + fn, { method: 'POST', body: args || {}, token });
  const publicUrl = (path) => `${url}/storage/v1/object/public/${BUCKET}/${path}`;

  return {
    online, url, key, req, rpc, publicUrl,

    /* ---------- người chơi ---------- */
    /** Upload ảnh JPEG lên Storage rồi tạo dòng trong bảng cards. Trả về dòng vừa tạo. */
    async uploadCard(jpegBlob, meta) {
      const d = new Date();
      const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const path = `${day}/${meta.player_id.replace(/[^A-Za-z0-9]/g, '').slice(0, 10)}-${Date.now().toString(36)}.jpg`;
      await req(`/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST', body: jpegBlob, timeout: 20000,
        headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'false', 'cache-control': '31536000' }
      });
      const rows = await req('/rest/v1/cards', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: Object.assign({}, meta, { image_path: path })
      });
      return rows && rows[0];
    },
    listCards(limit = 30) {
      return req(`/rest/v1/cards?select=id,nickname,frame,image_path,created_at&order=created_at.desc&limit=${limit}`);
    },
    treeCount: () => rpc('tree_count'),
    redeemCode: (code, player) => rpc('redeem_code', { p_code: code, p_player: player }),
    submitPull: (row) => req('/rest/v1/pulls', { method: 'POST', body: row, headers: { Prefer: 'return=minimal' } }),
    leaderboard: (player) => rpc('leaderboard_today', { p_player: player }),
    createDuel: (row) => req('/rest/v1/duels', { method: 'POST', body: row, headers: { Prefer: 'return=minimal' } }),
    playDuel: (a) => rpc('play_duel', a),
    myDuels: (player) => rpc('my_duels', { p_player: player }),
    vouchersLeft: () => rpc('vouchers_left_today'),
    claimVoucher: (a) => rpc('claim_voucher', a),
    grandSpin: (a) => rpc('grand_spin', a),     // {ok, prize, id} – máy chủ bốc thăm + đếm giới hạn chung
    grandClaim: (a) => rpc('grand_claim', a),
    logEvent(player, event, data) {
      if (!online) return;
      req('/rest/v1/events', {
        method: 'POST', keepalive: true, headers: { Prefer: 'return=minimal' },
        body: { player_id: player, event, data }
      }).catch(() => {});
    },

    /* ---------- admin (cần đăng nhập Supabase Auth) ---------- */
    async login(email, password) {
      return req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
    }
  };
})();
