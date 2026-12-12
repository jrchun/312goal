# 자동 백업 (2026-12-12, 사용자 결정: 무료로 직접)

Supabase 무료 요금제는 자동 백업이 없다(Pro 월 25달러부터 매일 7일 보관). 그래서 사이트 서버(Worker `haenya`)가 직접 복사한다.

## 어떻게 도나

- `wrangler.jsonc` `triggers.crons` = 30분마다(매시 7분·37분) → `worker/backup.ts` `runBackup`.
- 백업 전용 계정 `backup@system.haenya.app`(비밀번호 = HMAC(HAENYA_AUTH_SECRET, 이메일))으로 로그인. DB `backup_users`에 있어야 백업 함수가 열린다.
- 저장 곳: Cloudflare KV 이름공간(바인딩 `BACKUP`, 배포 때 wrangler가 자동으로 만듦, 무료 1GB).
  - `db/YYYY-MM-DD.json`: DB 전체(`backup_dump()`: public 표 전부 + 로그인 계정 id·이메일·가입 정보, 비밀번호 없음). 서울 날짜로 하루 한 번, 14일 보관.
  - `photo/<경로>`: 인증 사진 원본(작은 사진 `_t.jpg`는 원본에서 다시 만들 수 있어 뺌). 새 사진은 한 번에 40장까지, 지운 사진은 복사본도 지움.
  - `photos-index`: 복사한 사진 목록 `{경로: 1 | 0(파일 없음)}`, `db-last`: 마지막 DB 백업 날짜.
- 결과 기록: DB `backup_log` (최근 300줄).
  `bash scripts/db-apply.sh "select ran_at, kind, ok, detail from backup_log order by id desc limit 5"`

## 처음 한 번 (끝, 2026-12-12)

배포 뒤 첫 실행이 계정을 만든다 → 그 계정 id를 넣는다:
`bash scripts/db-apply.sh "insert into backup_users (user_id) select id from auth.users where email = 'backup@system.haenya.app' on conflict do nothing"`
(만든 때·마지막 로그인이 cron 시각과 맞는지 먼저 본다. 남이 먼저 같은 이메일로 만들었으면 서버 로그인이 실패한다.)
- 가입 때 프로필이 저절로 생긴다(이름 '친구', 그룹 없음 → 어느 화면에도 안 나옴). 지우지 말 것. `cleanup-test-accounts.sh`는 토스 이메일만 '친구' 후보로 보므로 이 계정은 안 잡힌다. 운영자 화면 숫자에서도 뺀다(`admin_dashboard`).

첫 실제 백업(2026-12-13 0시 37분 KST): DB 102KB, 사진 40장 복사(40장에 약 1분 45초). 남은 사진은 다음 실행들이 이어서 복사.

## 되살리기

- KV 내용은 Cloudflare 대시보드 › Storage & Databases › KV › `haenya-...BACKUP` 에서 열거나, `npx wrangler@4 kv key get --namespace-id <id> "db/2026-12-13.json"` 으로 받는다.
- DB: JSON의 `tables.<표 이름>` 배열을 같은 표에 다시 넣는다(스키마는 `docs/schema.sql`로 먼저 만든다). 로그인 계정은 같은 id·이메일로 다시 만들고 비밀번호는 HMAC(HAENYA_AUTH_SECRET, 이메일)로 맞춘다(되찾기와 같은 방식).
- 사진: `photo/<경로>`를 Storage `checkins` 버킷의 같은 경로에 올린다.
- 사진이 1GB(약 3000장)에 가까워지면 R2(10GB 무료)로 옮길지 정한다.
