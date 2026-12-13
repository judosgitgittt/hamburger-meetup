-- 2026-12-13 변경: 9:50부터 체크 가능, 회원은 왔어요 버튼으로만 체크
-- Supabase SQL Editor 에 통째로 붙여넣고 Run 하세요. 기존 기록과 비밀번호는 그대로입니다.

create or replace function check_in(p_id smallint, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare err text; d date := _seoul_today(); t time := (now() at time zone 'Asia/Seoul')::time; s text; cur text;
begin
  err := _check_pin(p_id, p_pin);
  if err is not null then return _fail(err); end if;
  if extract(isodow from d) not in (1,2,4) then return _fail('오늘은 모임이 없는 날이에요'); end if;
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
  if extract(isodow from p_day) not in (1,2,4) then return _fail('모임이 있는 날이 아니에요'); end if;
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
