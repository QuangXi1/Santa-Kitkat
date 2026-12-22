-- =========================================================
-- KÉO CRACKER CÙNG NOEL BẺ LÁI – Supabase schema
-- Chạy 1 lần trong Supabase > SQL Editor > New query > Run.
-- Chạy lại nhiều lần cũng không sao (idempotent).
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- Bảng ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Santa Card treo trên Cây thông chung
create table if not exists public.cards (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  player_id   text not null check (length(player_id) between 8 and 64),
  nickname    text check (length(nickname) <= 20),
  frame       text check (length(frame) <= 20),
  quote_type  text check (quote_type in ('joke', 'chal')),
  bar         text check (bar in ('classic', 'milo')),
  image_path  text not null check (image_path ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}/[A-Za-z0-9_-]+\.jpg$'),
  hidden      boolean not null default false
);
create index if not exists cards_created_idx on public.cards (created_at desc);

-- Mã in trên Santa Card trong hộp cracker thật (mỗi mã dùng 1 lần)
create table if not exists public.codes (
  code         text primary key check (code ~ '^[A-Z0-9]{6}$'),
  batch        text,
  created_at   timestamptz not null default now(),
  redeemed_at  timestamptz,
  redeemed_by  text
);

-- Mỗi lượt kéo (cho bảng xếp hạng + thống kê)
create table if not exists public.pulls (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  player_id   text not null check (length(player_id) between 8 and 64),
  nickname    text check (length(nickname) <= 20),
  force       int not null check (force between 0 and 99),
  mode        text not null default 'normal' check (mode in ('normal', 'duel'))
);
create index if not exists pulls_created_idx on public.pulls (created_at desc);

-- Thách đấu "Kéo với bạn"
create table if not exists public.duels (
  id                text primary key check (id ~ '^[A-Z0-9]{8}$'),
  created_at        timestamptz not null default now(),
  creator_id        text not null,
  creator_name      text check (length(creator_name) <= 20),
  creator_force     int not null check (creator_force between 0 and 99),
  challenger_id     text,
  challenger_name   text check (length(challenger_name) <= 20),
  challenger_force  int check (challenger_force between 0 and 99),
  played_at         timestamptz
);

-- Sự kiện đo lường (landing_view, start_click, ...)
create table if not exists public.events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  player_id   text check (length(player_id) <= 64),
  event       text not null check (length(event) <= 40),
  data        jsonb check (pg_column_size(data) < 2000)
);
create index if not exists events_created_idx on public.events (created_at desc);

-- Voucher đã phát (mỗi số điện thoại 1 voucher/ngày; chỉ lưu mã băm SĐT)
create table if not exists public.voucher_claims (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  day         date not null default ((now() at time zone 'Asia/Ho_Chi_Minh')::date),
  phone_hash  text not null check (length(phone_hash) between 8 and 80),
  player_id   text check (length(player_id) <= 64),
  prize       text not null check (length(prize) <= 20),
  code        text not null check (length(code) <= 30),
  unique (phone_hash, day)
);

-- ---------- Hàm tiện ích ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Bật RLS ----------
alter table public.admins enable row level security;
alter table public.cards  enable row level security;
alter table public.codes  enable row level security;
alter table public.pulls  enable row level security;
alter table public.duels  enable row level security;
alter table public.events enable row level security;
alter table public.voucher_claims enable row level security;

-- Xoá policy cũ (để chạy lại không lỗi)
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
           and tablename in ('admins','cards','codes','pulls','duels','events','voucher_claims') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- cards: người chơi KHÔNG đọc/ghi bảng trực tiếp (bảng có player_id). Xem thiệp qua hàm list_cards (chỉ trả cột
-- công khai, bỏ thiệp bị ẩn), treo thiệp qua hàm post_card (khi người chơi đã tick đồng ý). Admin làm được tất cả.
create policy cards_read   on public.cards for select to authenticated using (public.is_admin());
create policy cards_admin_upd on public.cards for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy cards_admin_del on public.cards for delete to authenticated using (public.is_admin());

-- codes: người chơi KHÔNG đọc được bảng mã (chỉ đổi qua hàm redeem_code); admin đọc được
create policy codes_admin on public.codes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- pulls / events: người chơi chỉ được ghi; admin đọc
create policy pulls_insert on public.pulls for insert to anon, authenticated with check (true);
create policy pulls_admin  on public.pulls for select to authenticated using (public.is_admin());
create policy events_insert on public.events for insert to anon, authenticated with check (true);
create policy events_admin  on public.events for select to authenticated using (public.is_admin());

-- duels: người chơi tạo được; đọc/cập nhật qua hàm; admin đọc
create policy duels_insert on public.duels for insert to anon, authenticated with check (challenger_id is null);
create policy duels_admin  on public.duels for select to authenticated using (public.is_admin());

-- voucher_claims: người chơi chỉ nhận qua hàm claim_voucher; admin đọc
create policy claims_admin on public.voucher_claims for select to authenticated using (public.is_admin());

create policy admins_self on public.admins for select to authenticated using (user_id = auth.uid());

-- ---------- Hàm cho người chơi ----------
-- Số quả châu trên cây
create or replace function public.tree_count() returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from public.cards where hidden = false;
$$;

-- Đổi mã cracker: {ok:true} hoặc {ok:false, reason:'invalid'|'used'}
create or replace function public.redeem_code(p_code text, p_player text) returns json
language plpgsql security definer set search_path = public as $$
declare v public.codes%rowtype;
begin
  p_code := upper(trim(p_code));
  select * into v from public.codes where code = p_code for update;
  if not found then return json_build_object('ok', false, 'reason', 'invalid'); end if;
  if v.redeemed_at is not null then return json_build_object('ok', false, 'reason', 'used'); end if;
  update public.codes set redeemed_at = now(), redeemed_by = left(p_player, 64) where code = p_code;
  return json_build_object('ok', true);
end $$;

-- Top 10 lực kéo hôm nay (giờ Việt Nam)
create or replace function public.leaderboard_today(p_player text default '') returns table (nickname text, best int, is_me boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(max(p.nickname), 'Ẩn danh') as nickname, max(p.force) as best, (p.player_id = p_player) as is_me
  from public.pulls p
  where (p.created_at at time zone 'Asia/Ho_Chi_Minh')::date = (now() at time zone 'Asia/Ho_Chi_Minh')::date
  group by p.player_id
  order by best desc, min(p.created_at) asc
  limit 10;
$$;

-- Người được thách chơi xong: ghi kết quả (tạo luôn nếu người thách chưa lưu được)
create or replace function public.play_duel(p_id text, p_player text, p_name text, p_force int,
                                            p_creator_name text, p_creator_force int) returns json
language plpgsql security definer set search_path = public as $$
declare v public.duels%rowtype;
begin
  if p_id !~ '^[A-Z0-9]{8}$' or p_force not between 0 and 99 then
    return json_build_object('ok', false, 'reason', 'invalid');
  end if;
  select * into v from public.duels where id = p_id for update;
  if not found then
    insert into public.duels (id, creator_id, creator_name, creator_force)
    values (p_id, 'unknown', left(p_creator_name, 20), greatest(0, least(99, p_creator_force)));
    select * into v from public.duels where id = p_id;
  end if;
  if v.creator_id = p_player then return json_build_object('ok', false, 'reason', 'self'); end if;
  if v.challenger_id is not null then
    return json_build_object('ok', false, 'reason', 'played', 'creator_force', v.creator_force);
  end if;
  update public.duels set challenger_id = left(p_player, 64), challenger_name = left(p_name, 20),
         challenger_force = p_force, played_at = now() where id = p_id;
  return json_build_object('ok', true, 'creator_force', v.creator_force, 'creator_name', v.creator_name);
end $$;

-- Hộp thư thách đấu của người tạo: ai đã nhận kèo
create or replace function public.my_duels(p_player text) returns table (
  id text, challenger_name text, challenger_force int, creator_force int, played_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, d.challenger_name, d.challenger_force, d.creator_force, d.played_at
  from public.duels d
  where d.creator_id = p_player and d.challenger_id is not null
  order by d.played_at desc limit 20;
$$;

-- Hạn mức voucher mỗi ngày (đổi số 150 ở đây nếu cần)
create or replace function public.voucher_daily_limit() returns int language sql immutable as $$ select 150 $$;

create or replace function public.vouchers_left_today() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, public.voucher_daily_limit() - (select count(*)::int from public.voucher_claims
                  where day = (now() at time zone 'Asia/Ho_Chi_Minh')::date));
$$;

-- Nhận voucher: {ok:true, left} hoặc {ok:false, reason:'phone_used'|'sold_out'|'invalid'}
-- LƯU Ý: OTP vẫn là giả lập ở trình duyệt. Bản thật cần Edge Function gửi/kiểm tra OTP Zalo ZNS
-- rồi mới gọi phần ghi nhận này bằng service key.
create or replace function public.claim_voucher(p_phone_hash text, p_player text, p_prize text, p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_used int;
begin
  if p_phone_hash is null or length(p_phone_hash) < 8 or p_prize not in ('tiktok10k', 'v5k', 'cvs') then
    return json_build_object('ok', false, 'reason', 'invalid');
  end if;
  perform pg_advisory_xact_lock(hashtext('kkc_voucher_' || v_day::text)); -- tránh vượt hạn mức khi nhiều người nhận cùng lúc
  if exists (select 1 from public.voucher_claims where phone_hash = p_phone_hash and day = v_day) then
    return json_build_object('ok', false, 'reason', 'phone_used');
  end if;
  select count(*) into v_used from public.voucher_claims where day = v_day;
  if v_used >= public.voucher_daily_limit() then
    return json_build_object('ok', false, 'reason', 'sold_out');
  end if;
  insert into public.voucher_claims (day, phone_hash, player_id, prize, code)
  values (v_day, p_phone_hash, left(p_player, 64), p_prize, left(p_code, 30));
  return json_build_object('ok', true, 'left', public.voucher_daily_limit() - v_used - 1);
end $$;

-- ---------- Hàm cho admin ----------
create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return json_build_object(
    'cards',        (select count(*) from cards),
    'cards_hidden', (select count(*) from cards where hidden),
    'pulls',        (select count(*) from pulls),
    'avg_force',    (select round(avg(force)::numeric, 1) from pulls),
    'players',      (select count(distinct player_id) from events),
    'codes_total',  (select count(*) from codes),
    'codes_used',   (select count(*) from codes where redeemed_at is not null),
    'duels',        (select count(*) from duels),
    'duels_played', (select count(*) from duels where challenger_id is not null),
    'vouchers',     (select count(*) from voucher_claims),
    'vouchers_today', (select count(*) from voucher_claims where day = (now() at time zone 'Asia/Ho_Chi_Minh')::date),
    'events',       (select coalesce(json_object_agg(event, n), '{}'::json)
                       from (select event, count(*) n from events group by event) e),
    'by_day',       (select coalesce(json_agg(x order by x.day), '[]'::json) from (
                       select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,
                              count(*) filter (where event = 'landing_view') as views,
                              count(*) filter (where event = 'pull_pop') as pulls,
                              count(*) filter (where event = 'card_created') as cards,
                              count(*) filter (where event = 'share_click') as shares,
                              count(*) filter (where event = 'buy_click') as buys
                       from events where created_at > now() - interval '14 days'
                       group by 1) x)
  );
end $$;

create or replace function public.admin_generate_codes(p_count int, p_batch text) returns setof text
language plpgsql security definer set search_path = public as $$
declare abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; made int := 0;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if p_count not between 1 and 2000 then raise exception 'count 1..2000'; end if;
  while made < p_count loop
    c := '';
    for i in 1..6 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    begin
      insert into public.codes (code, batch) values (c, left(p_batch, 40));
      made := made + 1;
      return next c;
    exception when unique_violation then null; -- trùng thì sinh lại
    end;
  end loop;
end $$;

-- ---------- Quyền gọi hàm ----------
revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_generate_codes(int, text) from public, anon;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_generate_codes(int, text) to authenticated;
grant execute on function public.tree_count(), public.redeem_code(text, text), public.leaderboard_today(text),
  public.play_duel(text, text, text, int, text, int), public.my_duels(text),
  public.vouchers_left_today(), public.claim_voucher(text, text, text, text) to anon, authenticated;

-- ---------- Kho ảnh (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cards', 'cards', true, 1048576, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists "kkc cards upload" on storage.objects;
drop policy if exists "kkc cards admin delete" on storage.objects;
drop policy if exists "kkc cards admin read" on storage.objects;
create policy "kkc cards upload" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'cards');
-- xoá ảnh trong Storage cần cả quyền SELECT lẫn DELETE trên storage.objects
create policy "kkc cards admin read" on storage.objects for select to authenticated
  using (bucket_id = 'cards' and public.is_admin());
create policy "kkc cards admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'cards' and public.is_admin());

-- ---------- Mã demo để thuyết trình ----------
insert into public.codes (code, batch) values
  ('NOEL24', 'demo'), ('KITKAT', 'demo'), ('XMAS25', 'demo'), ('BREAK4', 'demo'), ('SANTA1', 'demo')
on conflict do nothing;

-- ---------- Bước cuối: cấp quyền admin cho tài khoản của bạn ----------
-- Sau khi tạo user ở Authentication > Users, chạy (đổi email):
-- insert into public.admins (user_id) select id from auth.users where email = 'email-cua-ban@example.com';

-- =========================================================
-- GIẢI LỚN (vòng quay) – bốc thăm + đếm số lượng giải trên MÁY CHỦ
-- Giới hạn ở đây đúng cho TOÀN chiến dịch (mọi người chơi), khác với bản offline chỉ đếm trên từng máy.
-- Sửa cơ cấu giải ở grand_prize_config() cho khớp CONFIG.GRAND_PRIZES trong game.js.
-- =========================================================
create table if not exists public.grand_wins (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  day           date not null default ((now() at time zone 'Asia/Ho_Chi_Minh')::date),
  player_id     text not null check (length(player_id) <= 64),
  source        text not null check (source in ('code', 'collection')),
  source_ref    text not null check (length(source_ref) <= 64), -- mã cracker, hoặc player_id với Bộ sưu tập
  prize         text not null check (length(prize) <= 20),
  phone_hash    text check (length(phone_hash) <= 80),
  ship_name     text check (length(ship_name) <= 60),
  ship_address  text check (length(ship_address) <= 200),
  voucher_code  text check (length(voucher_code) <= 30),
  claimed_at    timestamptz,
  unique (source, source_ref)   -- mỗi mã cracker chỉ 1 lượt quay; Bộ sưu tập 1 lượt / người chơi
);
alter table public.grand_wins enable row level security;
drop policy if exists "kkc grand admin read" on public.grand_wins;
create policy "kkc grand admin read" on public.grand_wins for select to authenticated using (public.is_admin());

create or replace function public.grand_campaign_days() returns int language sql immutable as $$ select 14 $$;
create or replace function public.grand_prize_config() returns table (id text, rate numeric, max_total int, ord int)
language sql immutable as $$
  values ('special', 0.001, 2, 1), ('first', 0.005, 10, 2), ('second', 0.02, 50, 3), ('third', 0.05, 150, 4)
$$; -- 'consolation' = phần còn lại, không giới hạn

-- {ok:true, prize, id} hoặc {ok:false, reason:'invalid'|'used'}
-- LƯU Ý: lượt từ Bộ sưu tập chưa kiểm tra được trên máy chủ (bộ sưu tập đang lưu trên thiết bị); mỗi player_id chỉ được 1 lần.
create or replace function public.grand_spin(p_player text, p_source text, p_code text default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_ref text; r numeric := random(); acc numeric := 0; v_prize text := 'consolation'; c record; v_id bigint;
begin
  if p_player is null or length(p_player) < 4 or p_source not in ('code', 'collection') then
    return json_build_object('ok', false, 'reason', 'invalid');
  end if;
  if p_source = 'code' then
    v_ref := upper(trim(coalesce(p_code, '')));
    -- mã phải là mã thật, đã được chính người chơi này đổi qua redeem_code
    if not exists (select 1 from public.codes where code = v_ref and redeemed_by = left(p_player, 64)) then
      return json_build_object('ok', false, 'reason', 'invalid');
    end if;
  else
    v_ref := left(p_player, 64);
  end if;
  perform pg_advisory_xact_lock(hashtext('kkc_grand')); -- tránh phát quá số lượng khi nhiều người quay cùng lúc
  if exists (select 1 from public.grand_wins where source = p_source and source_ref = v_ref) then
    return json_build_object('ok', false, 'reason', 'used');
  end if;
  for c in select * from public.grand_prize_config() order by ord loop
    -- hết tổng số lượng, hoặc hết suất của hôm nay (ceil(max / số ngày)) -> bỏ qua, tỷ lệ dồn sang consolation
    if (select count(*) from public.grand_wins where prize = c.id) >= c.max_total then continue; end if;
    if (select count(*) from public.grand_wins where prize = c.id and day = v_day)
       >= ceil(c.max_total::numeric / public.grand_campaign_days()) then continue; end if;
    acc := acc + c.rate;
    if r < acc then v_prize := c.id; exit; end if;
  end loop;
  insert into public.grand_wins (day, player_id, source, source_ref, prize)
  values (v_day, left(p_player, 64), p_source, v_ref, v_prize) returning id into v_id;
  return json_build_object('ok', true, 'prize', v_prize, 'id', v_id);
end $$;

-- Ghi nhận nhận giải (sau khi xác thực SĐT). LƯU Ý: OTP vẫn giả lập ở trình duyệt; bản thật cần Edge Function Zalo ZNS.
create or replace function public.grand_claim(p_id bigint, p_player text, p_phone_hash text, p_name text, p_address text, p_code text)
returns json language plpgsql security definer set search_path = public as $$
begin
  update public.grand_wins
     set phone_hash = left(p_phone_hash, 80), ship_name = left(p_name, 60), ship_address = left(p_address, 200),
         voucher_code = left(p_code, 30), claimed_at = now()
   where id = p_id and player_id = left(p_player, 64) and claimed_at is null and prize <> 'consolation';
  return json_build_object('ok', found);
end $$;

grant execute on function public.grand_spin(text, text, text), public.grand_claim(bigint, text, text, text, text, text) to anon, authenticated;

-- =========================================================
-- SANTA CARD CÔNG KHAI: Cây thông chung + Tường Santa Card
-- Người chơi chỉ đi qua 2 hàm dưới (không chạm bảng cards trực tiếp -> không lộ player_id):
--   list_cards : thiệp không bị ẩn, chỉ cột công khai, phân trang theo (created_at, id)
--   post_card  : treo thiệp (chỉ gọi khi người chơi đã tick đồng ý), chống treo trùng 1 thiệp 2 lần
-- Chạy lại nhiều lần không lỗi.
-- =========================================================
alter table public.cards add column if not exists client_ref text check (client_ref ~ '^[A-Za-z0-9_-]{1,40}$');
create unique index if not exists cards_client_ref_uq on public.cards (player_id, client_ref) where client_ref is not null;
create index if not exists cards_wall_idx on public.cards (created_at desc, id desc) where hidden = false;

drop function if exists public.list_cards(int, timestamptz, uuid);
create function public.list_cards(p_limit int default 20, p_before_at timestamptz default null, p_before_id uuid default null)
returns table (id uuid, created_at timestamptz, nickname text, frame text, image_path text)
language sql stable security definer set search_path = public as $$
  select c.id, c.created_at, c.nickname, c.frame, c.image_path
  from public.cards c
  where c.hidden = false
    and (p_before_at is null
         or c.created_at < p_before_at
         or (p_before_id is not null and c.created_at = p_before_at and c.id < p_before_id))
  order by c.created_at desc, c.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- {ok:true, id, created_at[, dup:true]} hoặc {ok:false, reason:'invalid'|'no_image'|'limit'}
drop function if exists public.post_card(text, text, text, text, text, text, text);
create function public.post_card(p_player text, p_nickname text, p_frame text, p_quote_type text, p_bar text,
                                 p_image_path text, p_client_ref text) returns json
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_at timestamptz; v_owner text;
begin
  if p_player is null or length(p_player) not between 8 and 64
     or p_client_ref is null or p_client_ref !~ '^[A-Za-z0-9_-]{1,40}$'
     or p_image_path is null or p_image_path !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}/[A-Za-z0-9_-]+\.jpg$' then
    return json_build_object('ok', false, 'reason', 'invalid');
  end if;
  -- ảnh phải do chính người chơi này tải lên (tên tệp bắt đầu bằng mã người chơi) và đã có trong Storage
  if split_part(split_part(p_image_path, '/', 2), '-', 1) <> left(regexp_replace(p_player, '[^A-Za-z0-9]', '', 'g'), 10) then
    return json_build_object('ok', false, 'reason', 'invalid');
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'cards' and o.name = p_image_path) then
    return json_build_object('ok', false, 'reason', 'no_image');
  end if;
  -- đã treo thiệp này rồi (bấm 2 lần / thử lại sau khi mất mạng) -> trả lại dòng cũ, không tạo thêm
  select c.id, c.created_at into v_id, v_at from public.cards c where c.player_id = p_player and c.client_ref = p_client_ref;
  if found then return json_build_object('ok', true, 'id', v_id, 'created_at', v_at, 'dup', true); end if;
  select c.player_id into v_owner from public.cards c where c.image_path = p_image_path limit 1;
  if found then return json_build_object('ok', false, 'reason', 'invalid'); end if;
  -- chống spam nhẹ: tối đa 30 thiệp / người chơi / 24 giờ
  if (select count(*) from public.cards c where c.player_id = p_player and c.created_at > now() - interval '1 day') >= 30 then
    return json_build_object('ok', false, 'reason', 'limit');
  end if;
  insert into public.cards (player_id, nickname, frame, quote_type, bar, image_path, client_ref)
  values (p_player, nullif(left(trim(coalesce(p_nickname, '')), 20), ''), left(p_frame, 20),
          case when p_quote_type in ('joke', 'chal') then p_quote_type end,
          case when p_bar in ('classic', 'milo') then p_bar end, p_image_path, p_client_ref)
  on conflict (player_id, client_ref) where client_ref is not null do nothing
  returning id, created_at into v_id, v_at;
  if v_id is null then -- 2 yêu cầu cùng lúc: lấy dòng vừa được yêu cầu kia tạo
    select c.id, c.created_at into v_id, v_at from public.cards c where c.player_id = p_player and c.client_ref = p_client_ref;
    return json_build_object('ok', true, 'id', v_id, 'created_at', v_at, 'dup', true);
  end if;
  return json_build_object('ok', true, 'id', v_id, 'created_at', v_at);
end $$;

grant execute on function public.list_cards(int, timestamptz, uuid),
  public.post_card(text, text, text, text, text, text, text) to anon, authenticated;

-- ---------- Quyền trên bảng ----------
-- Project Supabase mới KHÔNG tự cấp quyền bảng cho anon/authenticated -> cấp đúng những gì các policy ở trên cho phép
-- (RLS vẫn lọc từng dòng). anon không có quyền gì trên bảng cards.
revoke all on table public.cards from anon;
grant select, update, delete on table public.cards to authenticated;                 -- chỉ admin (policy)
grant select, insert, update, delete on table public.codes to authenticated;         -- chỉ admin (policy)
grant insert on table public.pulls, public.events, public.duels to anon, authenticated;
grant select on table public.pulls, public.events, public.duels, public.voucher_claims,
  public.grand_wins, public.admins to authenticated;                                  -- chỉ admin (policy)
