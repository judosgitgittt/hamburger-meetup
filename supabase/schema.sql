-- 햄버거 회동 장부
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하세요.
-- 표(table)는 사이트에서 직접 열 수 없고, 아래 함수(RPC)를 통해서만 읽고 씁니다.
-- 비밀번호 확인, "회원은 자기 칸만 당일만", "방장은 언제든 전부" 규칙은 모두 여기서 지켜집니다.

create extension if not exists pgcrypto with schema extensions;

-- ───────────── 표 ─────────────
create table if not exists members (
  id            smallint primary key,
  name          text not null,
  ingredient    text not null unique check (ingredient in ('상추','양파','치즈','패티','토마토')),
  color         text not null,          -- 얼굴 색
  ink           text not null,          -- 선 색
  is_admin      boolean not null default false,
  pin_hash      text,
  failed_count  int not null default 0,
  locked_until  timestamptz
);

create table if not exists attendance (
  member_id   smallint not null references members(id) on delete cascade,
  day         date not null,
  status      text not null check (status in ('p','l','a','h')),  -- 출석 지각 결석 면제
  checked_at  timestamptz,                                         -- '왔어요'를 누른 시각
  updated_by  smallint references members(id),
  updated_at  timestamptz not null default now(),
  primary key (member_id, day)
);

create table if not exists holidays (
  day         date primary key,
  created_at  timestamptz not null default now()
);

create table if not exists day_changes (
  day   date primary key,
  meets boolean not null              -- true: 이 날 모임 추가, false: 이 날 모임 없음
);

create table if not exists payments (
  member_id   smallint not null references members(id) on delete cascade,
  month       date not null,              -- 그 달 1일
  amount      int  not null default 0,    -- 냈음 체크할 때의 금액
  paid        boolean not null default false,
  paid_at     timestamptz,
  primary key (member_id, month)
);

alter table members    enable row level security;
alter table attendance enable row level security;
alter table holidays   enable row level security;
alter table payments   enable row level security;
alter table day_changes enable row level security;
-- 정책(policy)을 하나도 만들지 않으므로 사이트에서 표를 직접 읽고 쓸 수 없습니다.
revoke all on members, attendance, holidays, payments, day_changes from anon, authenticated;

-- ───────────── 도우미 ─────────────
create or replace function _seoul_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date $$;

-- 비밀번호 확인. 맞으면 null, 틀리면 이유를 돌려줍니다. 5번 틀리면 10분 잠금.
create or replace function _check_pin(p_id smallint, p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare m members;
begin
  select * into m from members where id = p_id for update;
  if not found then return '없는 멤버예요'; end if;
  if m.locked_until is not null and m.locked_until > now() then
    return '비밀번호를 여러 번 틀려서 잠시 잠겼어요. 10분 뒤에 다시 해주세요';
  end if;
  if m.pin_hash is null then return '아직 비밀번호가 없어요. 방장에게 받아주세요'; end if;
  if p_pin is null or m.pin_hash <> crypt(p_pin, m.pin_hash) then
    update members
       set failed_count = case when failed_count >= 4 then 0 else failed_count + 1 end,
           locked_until = case when failed_count >= 4 then now() + interval '10 minutes' else locked_until end
     where id = p_id;
    return '비밀번호가 맞지 않아요';
  end if;
  update members set failed_count = 0, locked_until = null where id = p_id;
  return null;
end $$;

create or replace function _fail(msg text) returns jsonb
language sql immutable as $$ select jsonb_build_object('ok', false, 'error', msg) $$;

-- 모임 날인지: 날짜 바꾸기(day_changes)가 있으면 그걸 따르고, 없으면 월·수·목
create or replace function _is_meet(d date) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select meets from day_changes where day = d), extract(isodow from d) in (1,3,4))
$$;

-- ───────────── 읽기 (누구나) ─────────────
create or replace function get_board(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'today', _seoul_today(),
    'now',   to_char(now() at time zone 'Asia/Seoul', 'HH24:MI'),
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', id, 'name', name, 'ingredient', ingredient,
                  'color', color, 'ink', ink, 'is_admin', is_admin) order by id), '[]'::jsonb)
                from members),
    'attendance', (select coalesce(jsonb_agg(jsonb_build_object(
                  'member_id', member_id, 'day', day, 'status', status,
                  'checked_at', to_char(checked_at at time zone 'Asia/Seoul', 'HH24:MI'))), '[]'::jsonb)
                from attendance where day between p_from and p_to),
    'holidays', (select coalesce(jsonb_agg(day), '[]'::jsonb) from holidays where day between p_from and p_to),
    'changes', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'meets', meets)), '[]'::jsonb)
                from day_changes where day between p_from and p_to),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                  'member_id', member_id, 'month', month, 'paid', paid, 'amount', amount)), '[]'::jsonb)
                from payments where month between date_trunc('month', p_from)::date and p_to),
    'jar_total', (select coalesce(sum(amount), 0) from payments where paid)
  )
$$;

-- ───────────── 로그인 확인 ─────────────
create or replace function login(p_id smallint, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare err text; m members;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  select * into m from members where id = p_id;
  return jsonb_build_object('ok', true, 'id', m.id, 'name', m.name, 'is_admin', m.is_admin);
end $$;

-- ───────────── 왔어요 (본인, 오늘) ─────────────
-- 서버 시각으로 판정: 9:50 전엔 체크 불가, 10:10 전 출석, 10:30 전 지각, 그 뒤 결석
create or replace function check_in(p_id smallint, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare err text; d date := _seoul_today(); t time := (now() at time zone 'Asia/Seoul')::time; s text; cur text;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  if not _is_meet(d) then return _fail('오늘은 모임이 없는 날이에요'); end if;
  if exists (select 1 from holidays where day = d) then return _fail('오늘은 휴무예요'); end if;
  if t < time '09:50' then return _fail('아직 체크할 시간이 아니에요'); end if;
  select status into cur from attendance where member_id = p_id and day = d;
  if cur in ('p','l','h') then return _fail('오늘은 이미 체크했어요'); end if;
  s := case when t < time '10:10' then 'p' when t < time '10:30' then 'l' else 'a' end;
  insert into attendance (member_id, day, status, checked_at, updated_by, updated_at)
  values (p_id, d, s, now(), p_id, now())
  on conflict (member_id, day) do update
    set status = excluded.status, checked_at = excluded.checked_at,
        updated_by = excluded.updated_by, updated_at = now();
  return jsonb_build_object('ok', true, 'status', s, 'time', to_char(t, 'HH24:MI'));
end $$;

-- ───────────── 상태 바꾸기 ─────────────
-- 회원: 직접 바꿀 수 없음 (왔어요 버튼으로만 체크)
-- 방장: 누구든, 언제든, 무엇이든
create or replace function set_status(p_id smallint, p_pin text, p_target smallint, p_day date, p_status text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare err text; adm boolean;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  select is_admin into adm from members where id = p_id;
  if not _is_meet(p_day) then return _fail('모임이 있는 날이 아니에요'); end if;
  if p_status is not null and p_status not in ('p','l','a','h') then return _fail('알 수 없는 상태예요'); end if;
  if not adm then
    return _fail('출석은 왔어요 버튼으로만 체크해요. 고칠 건 방장에게 말해주세요');
  end if;
  if p_status is null then
    delete from attendance where member_id = p_target and day = p_day;
  else
    insert into attendance (member_id, day, status, updated_by, updated_at)
    values (p_target, p_day, p_status, p_id, now())
    on conflict (member_id, day) do update
      set status = excluded.status, updated_by = excluded.updated_by, updated_at = now();
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────── 방장 전용 ─────────────
create or replace function set_holiday(p_id smallint, p_pin text, p_day date, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare err text;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  if not (select is_admin from members where id = p_id) then return _fail('휴무는 방장만 정할 수 있어요'); end if;
  if p_on then insert into holidays (day) values (p_day) on conflict do nothing;
  else delete from holidays where day = p_day; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function set_paid(p_id smallint, p_pin text, p_target smallint, p_month date, p_paid boolean, p_amount int)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare err text; m date := date_trunc('month', p_month)::date;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  if not (select is_admin from members where id = p_id) then return _fail('냈음 체크는 방장만 할 수 있어요'); end if;
  if p_amount < 0 then return _fail('금액이 이상해요'); end if;
  insert into payments (member_id, month, amount, paid, paid_at)
  values (p_target, m, p_amount, p_paid, case when p_paid then now() end)
  on conflict (member_id, month) do update
    set amount = excluded.amount, paid = excluded.paid, paid_at = excluded.paid_at;
  return jsonb_build_object('ok', true);
end $$;

create or replace function reset_pin(p_id smallint, p_pin text, p_target smallint, p_new text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare err text;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  if not (select is_admin from members where id = p_id) then return _fail('비밀번호 재설정은 방장만 할 수 있어요'); end if;
  if p_new !~ '^[0-9]{4}$' then return _fail('비밀번호는 숫자 4자리예요'); end if;
  update members set pin_hash = crypt(p_new, gen_salt('bf')), failed_count = 0, locked_until = null
   where id = p_target;
  return jsonb_build_object('ok', true);
end $$;

create or replace function change_pin(p_id smallint, p_pin text, p_new text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare err text;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  if p_new !~ '^[0-9]{4}$' then return _fail('비밀번호는 숫자 4자리예요'); end if;
  update members set pin_hash = crypt(p_new, gen_salt('bf')) where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────── 실행 권한 ─────────────
revoke execute on function _check_pin(smallint, text) from public, anon, authenticated;
revoke execute on function _fail(text) from public, anon, authenticated;
revoke execute on function _is_meet(date) from public, anon, authenticated;
grant execute on function get_board(date, date)                                   to anon, authenticated;
grant execute on function login(smallint, text)                                   to anon, authenticated;
grant execute on function check_in(smallint, text)                                to anon, authenticated;
grant execute on function set_status(smallint, text, smallint, date, text)        to anon, authenticated;
grant execute on function set_holiday(smallint, text, date, boolean)              to anon, authenticated;
grant execute on function set_paid(smallint, text, smallint, date, boolean, int)  to anon, authenticated;
grant execute on function reset_pin(smallint, text, smallint, text)               to anon, authenticated;
grant execute on function change_pin(smallint, text, text)                        to anon, authenticated;

-- ───────────── 멤버 (이름은 나중에 바꾸면 됩니다) ─────────────
insert into members (id, name, ingredient, color, ink, is_admin) values
  (1, '주도', '상추',   '#C0DD97', '#27500A', true),
  (2, '예사', '패티',   '#F5C4B3', '#712B13', false),
  (3, '세은', '양파',   '#CECBF6', '#3C3489', false),
  (4, '영빈', '토마토', '#F7C1C1', '#791F1F', false),
  (5, '현서', '치즈',   '#FAC775', '#633806', false)
on conflict (id) do nothing;

-- 첫 비밀번호는 이 파일에 적지 마세요(저장소가 공개라서 보입니다).
-- README 의 "첫 비밀번호 정하기"를 보고 SQL Editor 에서 따로 실행하세요.

-- ───────────── 모임 날짜 바꾸기 ─────────────
-- 2026-12 셋째 주: 15일(화)·17일(목) 빼고 16일(수) 추가
insert into day_changes (day, meets) values
  ('2026-12-15', false), ('2026-12-16', true), ('2026-12-17', false),
  ('2026-12-22', false), ('2026-12-23', true)
on conflict (day) do update set meets = excluded.meets;
