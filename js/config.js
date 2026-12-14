// Supabase 연결 정보. 비워두면 체험 모드(이 브라우저에만 저장)로 돌아갑니다.
// anon key(공개용 키)는 공개 저장소에 올려도 됩니다. service_role key 는 절대 넣지 마세요.
window.CONFIG = {
  SUPABASE_URL: 'https://hermhuaiuhtdbfkxaikp.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhlcm1odWFpdWh0ZGJma3hhaWtwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMjYwNzksImV4cCI6MjExMjcwMjA3OX0.6HqLjjLi3AMizdwV6NIhvkVkYNhPuBzrKgVy-Wya57Y',
  // 이 날짜 전의 모임은 세지 않습니다 (첫 모임 날짜)
  DISCORD_URL: 'https://discord.gg/2jYxTEQmA',
  START_DATE: '2026-12-14',
  // 테이블 자리 (멤버 번호): 왼쪽 위, 가운데 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래
  // 1 주도, 2 예사, 3 세은, 4 영빈, 5 현서
  SEAT_ORDER: [1, 2, 3, 5, 4]
};
