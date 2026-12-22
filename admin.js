/* =========================================================
   admin.js – trang quản trị: thống kê, duyệt thiệp, tạo mã cracker, xuất CSV.
   Đăng nhập bằng Supabase Auth (email + mật khẩu). Quyền admin kiểm tra ở database (bảng admins).
   ========================================================= */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TKEY = 'kkc_admin_session';
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem(TKEY) || 'null'); } catch (e) { session = null; }

  if (!Api.online) { $('#offline').hidden = false; return; }

  const call = (path, opts = {}) => Api.req(path, Object.assign({ token: session && session.access_token }, opts));
  const rpc = (fn, args) => Api.rpc(fn, args, session && session.access_token);

  function logout() {
    session = null; try { sessionStorage.removeItem(TKEY); } catch (e) { /* */ }
    $('#dash').hidden = true; $('#logoutBtn').hidden = true; $('#who').textContent = '';
    $('#loginForm').hidden = false;
  }
  $('#logoutBtn').addEventListener('click', logout);

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#loginErr').textContent = '';
    try {
      session = await Api.login($('#email').value.trim(), $('#pw').value);
      try { sessionStorage.setItem(TKEY, JSON.stringify(session)); } catch (err) { /* */ }
      await start();
    } catch (err) {
      $('#loginErr').textContent = 'Sai email hoặc mật khẩu.';
    }
  });

  async function start() {
    try {
      await loadStats();
    } catch (err) {
      const notAdmin = /not admin/.test(err.message);
      logout();
      $('#loginErr').textContent = notAdmin
        ? 'Tài khoản này chưa có quyền admin. Chạy câu lệnh cấp quyền ở cuối supabase/schema.sql.'
        : 'Phiên đăng nhập hết hạn, đăng nhập lại nhé.';
      return;
    }
    $('#loginForm').hidden = true; $('#dash').hidden = false; $('#logoutBtn').hidden = false;
    $('#who').textContent = session.user && session.user.email ? session.user.email : '';
    $('#siteUrl').value = localStorage.getItem('kkc_site_url') || location.href.replace(/admin\.html.*$/, '');
    loadCards(); loadCodes();
  }

  async function loadStats() {
    const s = await rpc('admin_stats');
    const ev = s.events || {};
    const tiles = [
      ['Người chơi', s.players], ['Lượt xem trang', ev.landing_view || 0], ['Lượt kéo', s.pulls],
      ['Lực kéo TB', s.avg_force == null ? '–' : s.avg_force], ['Santa Card', s.cards], ['Thiệp bị ẩn', s.cards_hidden],
      ['Bấm chia sẻ', ev.share_click || 0], ['Mã đã dùng', `${s.codes_used}/${s.codes_total}`],
      ['Thách đấu', `${s.duels_played}/${s.duels}`], ['Bấm mua', ev.buy_click || 0],
      ['Voucher hôm nay', s.vouchers_today], ['Voucher đã phát', s.vouchers], ['Mở hộp quà', ev.box_open || 0], ['Xem intro', ev.intro_play || 0]
    ];
    $('#tiles').innerHTML = tiles.map(([k, v]) => `<div class="tile"><b>${esc(v)}</b><small>${esc(k)}</small></div>`).join('');

    const days = s.by_day || [];
    $('#byDay').innerHTML = '<tr><th>Ngày</th><th class="num">Xem trang</th><th class="num">Lượt kéo</th><th class="num">Tạo thiệp</th><th class="num">Chia sẻ</th><th class="num">Bấm mua</th></tr>' +
      (days.length ? days.slice().reverse().map((d) => `<tr><td>${esc(d.day)}</td><td class="num">${d.views}</td><td class="num">${d.pulls}</td><td class="num">${d.cards}</td><td class="num">${d.shares}</td><td class="num">${d.buys}</td></tr>`).join('')
        : '<tr><td colspan="6">Chưa có dữ liệu.</td></tr>');

    const order = ['landing_view', 'start_click', 'intro_play', 'intro_skip', 'box_open', 'pop_play', 'pull_start', 'pull_pop', 'gift_reveal',
      'card_frame_select', 'card_created', 'share_click', 'filter_click', 'code_redeem', 'otp_verified', 'voucher_claim', 'duel_create', 'duel_play', 'tree_view', 'buy_click'];
    const max = Math.max(1, ...order.map((k) => ev[k] || 0));
    $('#events').innerHTML = '<tr><th>Sự kiện</th><th class="num">Số lần</th><th style="width:45%"></th></tr>' +
      order.map((k) => `<tr><td><code>${k}</code></td><td class="num">${ev[k] || 0}</td><td><div class="bar" style="width:${((ev[k] || 0) / max) * 100}%"></div></td></tr>`).join('');
  }
  $('#refreshBtn').addEventListener('click', () => { loadStats().catch(() => {}); loadCards(); loadCodes(); });

  /* ---------- Thiệp ---------- */
  let cards = [];
  async function loadCards() {
    try {
      cards = await call('/rest/v1/cards?select=*&order=created_at.desc&limit=120');
      $('#cards').innerHTML = cards.length ? cards.map((c, i) => `
        <div class="thumb${c.hidden ? ' hidden' : ''}">
          <a href="${esc(Api.publicUrl(c.image_path))}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(Api.publicUrl(c.image_path))}" alt=""></a>
          <div><span><b>${esc(c.nickname || 'Ẩn danh')}</b> · ${esc(c.frame || '')}<br>${new Date(c.created_at).toLocaleString('vi-VN')}</span>
          <span class="acts"><button class="ghost" data-hide="${i}">${c.hidden ? 'Hiện lại' : 'Ẩn'}</button><button data-del="${i}">Xoá</button></span></div>
        </div>`).join('') : '<p class="note">Chưa có Santa Card nào.</p>';
    } catch (e) { $('#cards').innerHTML = '<p class="err">Không tải được thiệp.</p>'; }
  }
  $('#cards').addEventListener('click', async (e) => {
    const h = e.target.closest('[data-hide]'), d = e.target.closest('[data-del]');
    // Ẩn: thiệp biến mất khỏi Cây thông + Tường (hàm list_cards bỏ thiệp hidden), nhưng ẢNH vẫn mở được bằng link trực tiếp
    // vì bucket "cards" là công khai. Muốn gỡ hẳn ảnh thì dùng "Xoá".
    if (h) {
      const c = cards[+h.dataset.hide];
      try {
        await call('/rest/v1/cards?id=eq.' + c.id, { method: 'PATCH', body: { hidden: !c.hidden }, headers: { Prefer: 'return=minimal' } });
      } catch (err) { alert('Không đổi được trạng thái thiệp: ' + err.message); }
      loadCards(); loadStats().catch(() => {});
    }
    if (d) {
      const c = cards[+d.dataset.del];
      if (!confirm('Xoá hẳn thiệp này và ảnh của nó? Không khôi phục được.')) return;
      try {
        await call('/rest/v1/cards?id=eq.' + c.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      } catch (err) { alert('Không xoá được thiệp: ' + err.message); loadCards(); return; }
      try { await call('/storage/v1/object/cards/' + c.image_path, { method: 'DELETE' }); }
      catch (err) { alert('Đã xoá thiệp nhưng chưa xoá được ảnh trong Storage (ảnh vẫn mở được bằng link): ' + err.message); }
      loadCards(); loadStats().catch(() => {});
    }
  });

  /* ---------- Mã cracker ---------- */
  let codes = [];
  const siteUrl = () => ($('#siteUrl').value.trim() || location.href.replace(/admin\.html.*$/, '')).replace(/[?#].*$/, '');
  const codeLink = (c) => siteUrl() + '?code=' + c;
  async function loadCodes() {
    try {
      codes = await call('/rest/v1/codes?select=*&order=created_at.desc&limit=2000');
      $('#codes').innerHTML = '<tr><th>Mã</th><th>Lô</th><th>Trạng thái</th><th>Link (in QR)</th></tr>' +
        codes.slice(0, 300).map((c) => `<tr><td><code>${esc(c.code)}</code></td><td>${esc(c.batch || '')}</td>
          <td>${c.redeemed_at ? `<span class="pill used">Đã dùng ${new Date(c.redeemed_at).toLocaleDateString('vi-VN')}</span>` : '<span class="pill">Chưa dùng</span>'}</td>
          <td><code>${esc(codeLink(c.code))}</code></td></tr>`).join('');
    } catch (e) { $('#codes').innerHTML = '<tr><td class="err">Không tải được mã.</td></tr>'; }
  }
  $('#siteUrl').addEventListener('change', () => { try { localStorage.setItem('kkc_site_url', $('#siteUrl').value.trim()); } catch (e) { /* */ } loadCodes(); });
  $('#genForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = Math.max(1, Math.min(2000, parseInt($('#genCount').value, 10) || 0));
    const btn = e.submitter || $('#genForm button'); btn.disabled = true;
    $('#genMsg').textContent = 'Đang tạo…';
    try {
      const made = await rpc('admin_generate_codes', { p_count: n, p_batch: $('#genBatch').value.trim() || 'lo' });
      $('#genMsg').textContent = `Đã tạo ${made.length} mã mới. Tải CSV để đưa đi in QR.`;
      loadCodes(); loadStats().catch(() => {});
    } catch (err) { $('#genMsg').textContent = 'Lỗi tạo mã: ' + err.message; }
    btn.disabled = false;
  });

  /* ---------- Xuất CSV ---------- */
  function downloadCSV(name, rows) {
    const csv = rows.map((r) => r.map((v) => '"' + String(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  $('#csvCodes').addEventListener('click', () => downloadCSV('ma-cracker.csv',
    [['code', 'batch', 'redeemed_at', 'qr_link'], ...codes.map((c) => [c.code, c.batch, c.redeemed_at, codeLink(c.code)])]));
  $('#csvEvents').addEventListener('click', async () => {
    const rows = await call('/rest/v1/events?select=created_at,player_id,event,data&order=created_at.desc&limit=10000');
    downloadCSV('su-kien.csv', [['created_at', 'player_id', 'event', 'data'], ...rows.map((r) => [r.created_at, r.player_id, r.event, r.data])]);
  });
  $('#csvPulls').addEventListener('click', async () => {
    const rows = await call('/rest/v1/pulls?select=created_at,player_id,nickname,force,mode&order=created_at.desc&limit=10000');
    downloadCSV('luot-keo.csv', [['created_at', 'player_id', 'nickname', 'force', 'mode'], ...rows.map((r) => [r.created_at, r.player_id, r.nickname, r.force, r.mode])]);
  });

  if (session) start(); else $('#loginForm').hidden = false;
})();
