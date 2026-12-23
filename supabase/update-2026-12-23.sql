-- 2026-12-23 변경: 모임 요일을 월·수·목으로 (12/22 빼고 12/23 추가)
-- Supabase SQL Editor 에 통째로 붙여넣고 Run 하세요. 기존 기록과 비밀번호는 그대로입니다.

insert into day_changes (day, meets) values
  ('2026-12-22', false), ('2026-12-23', true)
on conflict (day) do update set meets = excluded.meets;

create or replace function _is_meet(d date) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select meets from day_changes where day = d), extract(isodow from d) in (1,3,4))
$$;
