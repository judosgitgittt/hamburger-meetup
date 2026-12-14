-- 2026-12-14 변경: 모임 날짜를 바꿀 수 있게 (이번 주 15·17일 빼고 16일 추가)
-- Supabase SQL Editor 에 통째로 붙여넣고 Run 하세요. 기존 기록과 비밀번호는 그대로입니다.

create table if not exists day_changes (
  day   date primary key,
  meets boolean not null              -- true: 이 날 모임 추가, false: 이 날 모임 없음
);

alter table day_changes enable row level security;
revoke all on day_changes from anon, authenticated;

-- 모임 날인지: 날짜 바꾸기(day_changes)가 있으면 그걸 따르고, 없으면 월·화·목
create or replace function _is_meet(d date) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select meets from day_changes where day = d), extract(isodow from d) in (1,2,4))
$$;
revoke execute on function _is_meet(date) from public, anon, authenticated;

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

insert into day_changes (day, meets) values
  ('2026-12-15', false), ('2026-12-16', true), ('2026-12-17', false)
on conflict (day) do update set meets = excluded.meets;
