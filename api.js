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
  // hàm chưa có trên máy chủ (chưa chạy lại supabase/schema.sql) -> reason 'schema'
  const schemaErr = (err) => { if (err && (err.status === 404 || /PGRST202/.test(err.message))) err.reason = 'schema'; return err; };

  return {
    online, url, key, req, rpc, publicUrl,

    /* ---------- người chơi ---------- */
    /** Treo thiệp lên Cây thông chung (CHỈ gọi khi người chơi đã tick đồng ý đăng công khai).
        Upload ảnh JPEG lên Storage rồi gọi hàm post_card. Gọi lại với cùng meta.client_ref (thử lại sau lỗi mạng)
        không tạo thiệp thứ 2: ảnh trùng tên được bỏ qua, post_card trả lại dòng cũ. Trả về {id, created_at}.
        Lỗi có err.reason: 'invalid' | 'no_image' | 'limit' | 'schema' (database chưa cập nhật) | lỗi mạng. */
    async uploadCard(jpegBlob, meta) {
      const d = new Date();
      const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const ref = String(meta.client_ref || Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
      const path = `${day}/${String(meta.player_id).replace(/[^A-Za-z0-9]/g, '').slice(0, 10)}-${ref}.jpg`;
      try {
        await req(`/storage/v1/object/${BUCKET}/${path}`, {
          method: 'POST', body: jpegBlob, timeout: 20000,
          headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'false', 'cache-control': '31536000' }
        });
      } catch (err) {
        // ảnh đã lên ở lần thử trước (lỗi xảy ra ở bước sau) -> dùng lại, không tải lần 2
        if (!(err.status === 409 || /"409"|Duplicate|already exists/i.test(err.message))) throw err;
      }
      let r;
      try {
        r = await rpc('post_card', {
          p_player: meta.player_id, p_nickname: meta.nickname || null, p_frame: meta.frame || null,
          p_quote_type: meta.quote_type || null, p_bar: meta.bar || null, p_image_path: path, p_client_ref: ref
        });
      } catch (err) { throw schemaErr(err); }
      if (!r || !r.ok) { const e = new Error('post_card: ' + ((r && r.reason) || 'failed')); e.reason = (r && r.reason) || 'failed'; throw e; }
      return { id: r.id, created_at: r.created_at, image_path: path };
    },
    /** Thiệp công khai, mới nhất trước. Phân trang: truyền before = {at, id} của thiệp cuối trang trước.
        Trả về [{id, created_at, nickname, frame, image_path}] – không có player_id. */
    async listCards(limit = 20, before) {
      try {
        return (await rpc('list_cards', {
          p_limit: limit, p_before_at: (before && before.at) || null, p_before_id: (before && before.id) || null
        })) || [];
      } catch (err) { throw schemaErr(err); }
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
