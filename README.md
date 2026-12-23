# 햄버거 회동

매주 월·수·목 10시 focusmate 출석판. 화면은 GitHub Pages, 장부는 Supabase.

## 규칙
- 9:50~10:10 출석, 10:10 이후 지각, 10:30 이후 결석. 시간은 "왔어요"를 누른 순간의 서버 시각(서울)으로 판정합니다.
- 지각 2번 = 결석 1번. 달이 바뀌면 짝 없는 지각은 사라집니다.
- 매달 감튀 3봉지. 결석 1번마다 한 봉지가 사라지고, 다 먹은 뒤부터 결석 1번에 1,000원.
- 체크하지 않고 지나간 모임은 결석으로 칩니다.
- 회원: "왔어요" 버튼만 누릅니다. 9:50부터 누를 수 있고, 상태는 서버 시각으로 정해집니다.
- 방장: 누구 칸이든 언제든, 휴무 지정, 냈음 체크, 비밀번호 재설정.
- 냈음 체크한 돈이 간식 회식 저금통에 쌓입니다.

## 설정 순서

### 1. Supabase 장부 만들기
1. Supabase 에서 새 프로젝트를 만듭니다 (지역은 Northeast Asia (Seoul) 추천).
2. 왼쪽 메뉴 SQL Editor → New query → `supabase/schema.sql` 내용을 통째로 붙여넣고 Run.
3. 이름을 바꾸려면 같은 곳에서:
   ```sql
   update members set name = '진짜이름' where id = 1;
   ```

### 2. 첫 비밀번호 정하기 (이 파일과 저장소에는 적지 마세요)
SQL Editor 에서 멤버마다 실행합니다. `1234` 자리에 숫자 4자리를 넣으세요.
```sql
update members set pin_hash = extensions.crypt('1234', extensions.gen_salt('bf')) where id = 1;
```
처음 한 번만 하면 되고, 그다음부터는 방장이 사이트 카드에서 "비밀번호 다시 정해주기"로 바꿀 수 있습니다.

### 3. 사이트에 연결
Supabase → Project Settings → API 에서 두 값을 복사해 `js/config.js` 에 넣습니다.
- Project URL → `SUPABASE_URL`
- anon public key → `SUPABASE_ANON_KEY` (공개돼도 괜찮은 키)
- service_role key 는 절대 넣지 마세요.
- `START_DATE` 를 첫 모임 날짜로 바꿉니다.

### 4. GitHub Pages
저장소에 올린 뒤 Settings → Pages → Branch: main, 폴더: / (root) → Save.
몇 분 뒤 `https://아이디.github.io/저장소이름/` 에서 열립니다.

## 모임 날짜 바꾸기

평소에는 월·수·목에 모입니다. 특정 날만 바꾸려면 Supabase SQL Editor 에서 실행하세요. 사이트는 고칠 필요 없습니다.

```sql
-- false: 그날 모임 빼기, true: 그날 모임 넣기
insert into day_changes (day, meets) values
  ('2026-12-15', false), ('2026-12-16', true)
on conflict (day) do update set meets = excluded.meets;

-- 되돌리기
delete from day_changes where day = '2026-12-16';
```

그날 모임을 쉬기만 할 거라면 사이트에서 방장이 "휴무로 지정"을 누르면 됩니다.

## 체험 모드
`js/config.js` 가 비어 있으면 체험 모드로 열립니다. 기록은 그 브라우저에만 저장되고, 비밀번호는 모두 `0000`, 주도가 방장입니다.

로컬에서 보기:
```bash
python3 -m http.server 8765
```
그다음 http://localhost:8765 를 엽니다.

## 파일
- `index.html`, `css/style.css`: 화면
- `js/draw.js`: 가게, 테이블, 버거, 감튀 그림
- `js/app.js`: 규칙 계산과 화면 동작
- `js/api.js`: Supabase 연결 (+ 체험 모드)
- `supabase/schema.sql`: 장부 표와 권한 규칙
