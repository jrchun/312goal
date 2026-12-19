# 했냐 (HAENYA)

@AGENTS.md

## 답변 언어 (가장 중요)

- 사용자에게 하는 답변은 **반드시 한국어**. 전문 용어는 쉬운 말로 풀고, 코드·파일명·명령어는 그대로 두되 무엇인지 덧붙인다.
- 사용자는 개발 지식이 많지 않다. 작업 끝에 직접 확인하는 방법을 알려준다.

## 이 문서 사용법

- 여기는 **지금 지킬 규칙만** 둔다. "언제 왜 그렇게 정했나"는 `docs/decisions.md`(예전 CLAUDE.md 원문, 날짜별 결정)에서 필요한 부분만 찾아 읽는다(`grep`).
- 새 결정은: 규칙이 바뀌면 여기를 고치고(한두 줄), 이유·경위는 `docs/decisions.md` 끝에 날짜와 함께 덧붙인다. 여기에 경위를 쌓지 않는다.
- 토스판 상세(SDK·검수·콘솔)는 `docs/toss-miniapp.md`.

## 무엇인가

친구 그룹 운동 인증 + 서로 찌르기. 웹(https://haenya.woongstudio.com) + 토스 미니앱 "했나요?"가 **같은 코드·같은 DB**. 2027-01-01 웹 오픈, 토스 1월 중순 목표.

## 스택

- Expo SDK 58 + Expo Router(`src/app/`) + TypeScript. Supabase(Auth/DB/Storage). 웹은 `expo export` 정적 결과(`dist/`)를 Cloudflare Workers `haenya`에 배포.
- **비즈니스 규칙은 DB 함수·RLS에.** 화면은 얇게. 앱은 표에 직접 쓰지 않고 함수를 부른다.
- 시간대 Asia/Seoul, **하루 기준 새벽 3시**(주간 리셋 = 월요일 03시). 날짜 계산 `src/lib/dates.ts`(DB와 같은 규칙, 최종 판정은 DB).
- 플랫폼별 코드는 `*.web.ts` / `*.native.ts`. 앱(native)은 2단계라 사진·로그인 등은 최소만.
- `npx expo install`은 `EXPO_OFFLINE=1`을 붙인다(api.expo.dev 막힘).
- 옆 폴더 `../312goal/`(옛 사이트, 옛 Supabase)와 코드·DB·비밀값을 섞지 않는다.

## 웹판 · 토스판 두 벌

- **웹이 기준(사용자 결정 2026-12-13)**: 새 기능·수정은 웹에 먼저, 토스는 번들로 따라간다. 토스 전용 기능(리그·토스 로그인·알림 등)만 예외. **웹에서 토스로 옮기라는 안내·버튼·링크를 다시 만들지 않는다.**
- 화면 구조·모양은 웹·토스 같게(토스판 구조 기준). 단 웹은 토스처럼 보이면 안 된다: 토스 글꼴(Toss Product Sans는 토스 빌드만)·토스 파랑·토스 로고 느낌 금지, 했냐 빨강·했나요정 유지.
- 토스 빌드(`npm run build:ait`, `EXPO_PUBLIC_TARGET=toss`)는 `src/toss/`의 **같은 경로 파일**을 원래 파일 대신 끼운다(`metro.config.js`). 새로 만들면 `src/toss/_check.ts`에 한 줄. 토스 SDK는 `src/toss/sdk.ts`에서만.
- `src/app/`·`+html`은 못 갈아 끼우니 작은 차이는 `IS_TOSS`, 큰 차이는 부품으로 빼서 갈아 끼운다.
- **문구**: 화면 문구는 `src/copy/<화면>.ts`(웹, 반말) + `src/toss/copy/<화면>.ts`(토스, 해요체). 새 문구는 **두 파일 다**(빠지면 typecheck 오류). 약관 본문 `src/components/docs/`(토스 `src/toss/components/docs/`).
- 토스판 첫 진입: 이름·약관 전엔 예시 그룹 둘러보기 `/tour`(DB 안 읽음) → 버튼을 누르면 `/login`. 가입 전에 동의·이름을 먼저 받지 않는다(토스 피드백 2026-12-11).
- 토스판 규칙: 로그인 화면 없음(토스 자동 로그인 `/api/toss-login`), 숫자 4자리·웹 되찾기·"코드/로그인" 문구 없음(검수 반려 사유), 라이트 모드만, 확대 금지, 자체 뒤로 버튼 없음, 공유 링크는 `intoss://haenya?...`만(웹 주소 금지).
- 웹 전용 기능(카카오 공유·되찾기·홈 화면 추가)은 `IS_TOSS`로 가린다. 웹 화면을 고치면 토스판도 같이 바뀌는지 확인.
- **전체 유저가 기본, 그룹은 선택(사용자 결정 2026-12-15)**: 하단 메뉴 홈 / 순위 / 그룹 / 마이. 가입하면 내 그룹이 저절로 생기지만 **그룹에 나 혼자면 화면에선 "그룹 없음"**(홈 위 줄 "전체 · 주차", 홈 아래 "방금 한 사람" `recent_public`, 그룹 탭 빈 화면·홈의 잠긴 찌르기 → 그룹 만들기 창 `CreateGroupSheet` = 이름 정하고 초대, 인증 완료 카톡 카드 링크는 3일 초대장, 설정의 그룹 칸·그룹 나가기 숨김, 초대 링크는 옮기기 묻지 않고 바로 참여 `move_group`). 순위 탭 = 이번 주 리그 20명(`league_board`, 웹·토스 모두, `PublicRank`) + 전체 한 줄(`everyone_board`). **전체 공간엔 사진 절대 안 보임**(이름·캐릭터·횟수·운동만), 그룹과 리그는 섞지 않는다.
- 토스판 전용 기능: 행동 기록 `track()`(`src/lib/track.ts`, 새 이름은 `TrackName`에).
- 찌르기 알림(토스 푸시): 동의 → `/api/push-key`(식별키 암호화 저장, DB `toss_push`), 찌르기 성공 → `pushNudge()` → `/api/nudge-push`(하루 1번, DB `nudge_push_claim`). 템플릿 코드 `TOSS_NUDGE_TEMPLATE`(`src/toss/config.ts`·`functions/api/nudge-push.ts` 두 곳)가 비면 전부 꺼짐. 알림 문구는 있었던 일만("~하러 가기" 같은 권유 금지 — 기능성 메시지 규칙). 동의는 홈 안내 줄(`PushAskToast`, 첫 인증 뒤에만)에서 한 번(가입 직후엔 묻지 않음 — 토스 "로그인 직후 연달아" 금지)(`push-asked:<id>`), 첫 찌르기 뒤 한 번(`push-asked-poke:<id>`), 설정에서는 언제든. 알림을 켠 사람에겐 안 묻는다. 찌르기를 동의 조건으로 걸지 않는다(선택 동의 강제 금지).

## 디자인 (지금 규칙)

- **토큰은 `src/theme.ts`만.** 색·폰트·크기 하드코딩 금지, 새 값은 theme.ts에 먼저. 웹·토스 같은 토큰·부품(`src/components/`, `src/lib/tabBar.ts`).
- 모양: 흰 바탕(웹 밝게만 크림 `webLight` — 2026-12-13 토스판 구조로 맞출 때도 크림 유지, 사용자 결정), 연회색 둥근 칸(`color.surface`, `radius`), 가는 선(`color.line`), 떠 있는 하단 메뉴(390px 가운데), 빨강 주 버튼(글자 `color.onRed`), 큰 제목·숫자 Black Han Sans, 본문 Gothic A1.
- 어둡게 모드(웹만): 색이 CSS 변수라 `+html.tsx`의 `colorCss`가 바꾼다(어두운 값 `theme.ts`의 `dark`). 사진·카메라 위는 고정색 `color.ink`/`color.paper`, canvas는 `paint`. 빨강 위 글자에 `color.cream` 쓰지 말 것(→ `onRed`). 토스는 밝게만.
- 했나요정 = 도트 사람 캐릭터(`src/lib/people.ts`, 설명 `docs/people.md`). **화면 문구에선 "했나요정"·"요정"을 쓰지 않고 "캐릭터"**(내 것 "내 캐릭터", 남의 것 "민지 캐릭터", 사진 숨김 땐 "캐릭터만"). 코드 이름(mochi 등)은 그대로. 도트는 정수 배율로만 키운다(120의 배수 크기).
- 원칙: **한 화면 한 문장**, 빨강은 화면에서 가장 중요한 한 곳만, 주 버튼 화면당 1개·아래쪽, 터치 44px 이상, 이모지 금지, 화면 안 일러스트 금지(예외: 요정 캐릭터, 이름 동그라미, 2+1 황금별 `color.gold`).
- 화면 높이: 아이폰 Safari 보이는 높이 ≈ 692px. **홈에 뭘 더 넣으면 390×692에서 소식 2줄까지 보이는지** 확인. 주 버튼이 밀리면 `Screen`의 `footer`.
- 화면 전용 링크 미리보기는 빌드 뒤 `scripts/fix-web-assets.mjs`의 `PAGE_OG`가 그 화면 HTML만 바꾼다(지금 `/2027` → `og-2027.png`, 원본 `assets/brand/og-2027.html`).
- 아이콘·링크 미리보기 원본 `assets/brand/brand.html` → `node assets/brand/render.cjs`로 전부 다시 만든다. 토스 로고·카카오 아이콘은 콘솔에 사람이 올림.

## 문구 말투

- 웹: 반말, 짧게, 마침표로 끊는다. 숫자·이름을 쓴다. 느낌표·존댓말·"~하세요" 줄이고 이모지·외모·체중·욕설 금지. 놀리는 대상은 "안 한 행동", 망신은 그룹 안에서만.
  예) "성우. 이번 주 아직 두 번." / "했다. 한 번 남았다." / "오늘 찍은 사진만 된다." / "5일째 무소식"
- 토스: 같은 내용을 해요체로, 서비스 이름 "했나요?".
- 오류 코드 → 문구는 `src/lib/errors.ts`(DB에 새 코드를 만들면 둘 다).
- 이름 부르기 `callName()`(민지야/고은아), 순서 `ordinalWord()`, 주차 `weekName`("12월 첫째 주") — `src/lib/korean.ts` 등. 화면에 "W49"·"시즌" 쓰지 않는다.

## 계정 · 로그인

- 웹은 **첫 화면이 없다**(2026-12-19 밤 사용자 결정 "그냥 첫화면 없애자", 처음엔 이름을 받지 않고 가입은 인증 때만): `/`에 처음 온 사람은 저절로 이름 없는 계정(`useGuestStart('/home')`, 그동안 이름+달리는 캐릭터만) → 홈. 검색·미리보기 로봇·자동 브라우저(`?test=1` 없으면)는 계정을 안 만들고 예전 첫 화면을 본다. 새 기기의 기존 회원은 손님 홈 [전에 쓰던 기록 찾기] → `/restore`(손님은 `/restore`에 머물 수 있다). `/2027` [오늘 시작하기]도 같은 손님 홈으로. 손님 → 홈 → [인증샷 올리기] → 올리기 직전 동의 한 줄(`Consent`, 처음엔 비어 있음, 사진 저장 전 필수) → 손님으로 올림 → 완료 화면에서 이름 한 칸(`NameField`, "천성우" → 성/이름 자동 나눔). 사진 없이 이름 먼저 받는 길은 만들지 않는다(`/later`는 첫 화면으로). 캐릭터는 첫 인증 뒤 홈이 띄운다. 손님 `isGuest` = 이름 없음(동의는 했을 수 있음), 홈에 [이름 넣기]·[주소 복사] 줄, 첫 화면 숫자는 로그인 없이 `landing_pulse`. 비밀번호는 나중에(홈 한 줄·설정). 화면 들어가는 조건 `profileComplete` = 이름·약관 마침 또는 손님, 초대 합류는 `isNamed`, `/login`은 `fullyRegistered`(비밀번호까지)면 넘긴다. 손님은 기본 이름 '친구'를 화면에 부르지 않는다.
- 웹: **기기 등록 + 이름·비밀번호(숫자 4자리)로 되찾기**(화면 문구는 "비밀번호 (숫자 4자리)", 2026-12-17). `/api/register`(가짜 이메일+HMAC 비밀번호), `/api/restore`(DB `verify_pin`, 5번 틀리면 15분·하루 15번 틀리면 하루 잠금). 되찾기 그룹 목록은 그룹 이름 앞 두 글자 이상을 쳐야 나온다(`restore_groups(p_query)`), `/api/claim`(운영자가 미리 만든 자리 첫 입장). 비밀값 `HAENYA_AUTH_SECRET`는 **바꾸지 말 것**(전원 되찾기 필요해짐).
- 토스: `/api/toss-login`(계정 `t…@toss.haenya.app`). 웹 계정과 연결 `toss_links`(웹 `/move`에서 코드 → `intoss://haenya?move=코드`). DB 함수 먼저 반영 후 Worker 배포.
- 로그아웃은 이 브라우저만 `signOut({ scope: 'local' })`, 계정 바꿀 땐 기다린 뒤 이동.
- 상태는 `useSession()`(`src/lib/session.tsx`): 읽기 실패 ≠ 프로필 없음(다시 읽음), 겹친 읽기는 마지막만 반영.
- 그룹 합류는 3일짜리 초대장(`create_invite` → `/join/토큰`)으로만. 그룹 고정 코드(`invite_code`)는 이미 멤버인 사람용(카톡 링크 길잡이·되찾기·미리 만든 자리).
- 목표는 모두 주 3회·올해 150(늦게 오면 남은 날만큼, `default_season_goal()`). 저장된 목표는 들어온 해의 것이고 다음 해부터는 150(DB `season_goal_for`, 앱 `seasonGoalNow`). 앱은 목표를 못 바꾼다.
  건강모임_2026(초대 코드 FB8SHE98, 실제 운영 모임)만 2026년 동안 "주간 목표 없음" 모드 → **2027-01-01에 SQL로 주 3회로 맞추고**(연간 150은 `season_goal_for`가 저절로), 그 뒤 "주간 목표 없음" 화면 코드는 지워도 된다.
- **테스트 계정은 반드시 지운다(사용자 결정 2026-12-09).** 만들 땐 성 '테'. 테스트·토스 테스트 QR(`deploy:ait`) 작업을 한 날은 **작업 끝에 `bash scripts/cleanup-test-accounts.sh`(목록만) → `--delete`**(사진 파일 먼저, 그다음 `delete_user_account`). 이 스크립트 후보는 묻지 않고 지운다.
  테스트는 새 유저로 안 잡힌다: 운영자 숫자는 `is_test_user()`(성 '테')를 빼고, 이탈 기록은 자동 테스트 브라우저·`?test=1` 기기를 안 남기며 계정을 지우면 그 기기 기록도 지운다(트리거). 그래서 테스트 계정은 꼭 성 '테'.
  **안 쓰는 손님 자동 정리(2026-12-19 사용자 결정)**: 백업 Worker가 하루 한 번(그날 DB 백업 뒤) `cleanup_idle_guests()` → 웹 계정·이름 없음·만든 지 3일·인증 0·비밀번호 없음·백업/운영자/미리 만든 자리/토스 연결 아님·다른 사람 있는 그룹 아님만 지운다(`idle_guests()`, 결과 `backup_log` kind `cleanup`). 사진 있는 손님은 안 지운다.
  후보 = 성 '테'·이름 '테…' + 토스 계정 중 이름 기본값 '친구'(이름 입력 전에 멈춤)이고 그룹·인증 없음. ★ 토스판 정식 오픈 뒤엔 '친구'가 진짜 사람일 수 있으니 그때부턴 '친구'는 묻고 지운다.

## 웹 함정 — 다시 만들지 말 것

- `<Redirect>`는 `useScreenFocused()`가 true일 때만(아래 깔린 화면이 엉뚱하게 보냄).
- 주소 `?값`이나 기기 판단으로 **첫 화면 글자를 바꾸지 말 것**(React #418). `useHydrated()`가 true일 때만.
- `+html.tsx`: `headNodes`·`bodyNodes` 꼭 넣기, `body{word-break:keep-all}` 지우지 말기, 글꼴 CSS는 `media=print`→`all` 인라인 스크립트(문자열 onLoad 금지).
- 없는 주소는 `+not-found.tsx` → 빌드 때 `404.html`(Worker `not_found_handling: "404-page"`).
- 사진은 canvas로 다시 그려 EXIF(GPS 포함)를 지운다. `exifr` lite에 `pick` 옵션 쓰지 말 것.
- 카톡 밖 브라우저는 카드 준비 후 `KakaoSendSheet` 버튼을 눌러야 `sendDefault`(사람이 누른 순간이어야 카톡이 열림). 찌르기 기록은 실제로 보낸 뒤에만.
- 사진 삭제는 **Storage 파일 먼저 → DB 함수**(SQL로 storage.objects 못 지움). 작은 사진 `_t.jpg`도 같이.

## DB (Supabase)

- 프로젝트 `https://hfnwadutbowgxrosnypz.supabase.co`, 스키마는 `docs/schema.sql` 하나(재실행 안전).
- 바꾸면: `docs/db-test/run.sh`(로컬 Postgres)로 검증 → `bash scripts/db-apply.sh`로 직접 반영(사용자에게 SQL 붙여넣기 시키지 않음). 확인용 SQL은 `bash scripts/db-apply.sh "select ..."`.
- 돌려주는 칸을 바꾸면 앞에 `drop function if exists`.
- **새 함수엔 authenticated 실행 권한이 자동으로 붙는다** → 내부용은 schema.sql 끝 revoke 목록에.
- 그룹 소식은 DB가 남긴다(`log_event`, 앱은 못 씀). 새 종류를 만들면 `src/lib/feed.ts` `feedText`도.
- 탭 데이터는 한 번에: `group_tab(gid)`, `my_tab(gid)` → `src/lib/tabData.ts`, 임시 저장 `src/lib/cache.ts`, 사진 주소 50분 재사용 `src/lib/photos.ts`, 받은 격자 사진은 브라우저 저장소에 두고 다시 안 받음 `src/lib/photoCache.web.ts`(로그아웃 때 비움).
- 이탈 기록(웹만, 첫 화면 `home`·홍보 `/2027`): `src/lib/funnel.ts`(`funnelView`·`funnelStep`) → DB `log_funnel`(비로그인 가능, 표 `page_funnel`, 이름·IP 없이 무작위 번호) → 운영자 `/admin`의 `admin_funnel`(페이지 골라 봄). 출처는 주소 `?from=` → 앱 안 브라우저(쓰레드·인스타·카톡, 이름 없는 앱은 `inapp`) → 들어오기 전 사이트. 처음 direct였던 기기는 나중에 출처가 보이면 바꾼다.
- 이름 금지어 `name_banned`(schema.sql 10-1). 관리자 추가(`admins`)는 사용자에게 먼저 묻기.
- 자동 백업: Worker cron(30분마다) → `worker/backup.ts` → KV `BACKUP`(DB 하루 한 번 14일 보관, 사진 이어서 복사). 결과 `backup_log`, 되살리기 `docs/backup.md`. 표를 새로 만들면 `backup_dump()`가 저절로 넣는다.

## 배포 · 명령

- main에 합치면 Workers Builds가 자동 배포(기준 폴더 `haenya`, `npm run build:web` → `npx wrangler@4 deploy`). 상태는 Cloudflare MCP로 확인.
- 서버 코드 `functions/api/*.ts`(Pages 형식) → `worker/index.ts` 목록에 연결. 새 API는 목록에도 추가. `/api/*`는 로컬 `npm run web`에선 안 돈다(배포 주소 또는 `npx wrangler@4 dev`).
- 옛 주소 haenya.pages.dev는 `functions/_middleware.ts`로 새 주소 넘겨주기만.
- 큰 기능을 바꾸면 `public/app.json`의 `updatedAt`.

```bash
npm run typecheck    # 타입 검사
npm run web          # 개발 서버
npm run build:web    # 웹 → dist/
npm run build:ait    # 토스 → haenya.ait (설정·패키지가 그대로면 이어서 묶어 5초, 강제로 처음부터 CLEAR=1)
AIT_API_KEY=proxy-injected npm run deploy:ait -- -m "메모"  # 토스 콘솔에 올리기(테스트 QR)
bash scripts/test-toss-login.sh
bash scripts/cleanup-test-accounts.sh   # 테스트 계정 찾기 (--delete 로 지움)
```

## 라우트

`/` 첫 화면(사람은 바로 손님 홈, 로봇만 [시작하기] 화면) · `/join/[code]` 초대 · `/login` 시작하기 · `/restore` 되찾기 · `/joined` 합류 확인 · `/create-group`(화면 없음, 내 그룹 자동 생성) · `/goal` 목표 설명(초대받은 사람만 처음 한 번, 캐릭터 다음 → 홈. 웹 첫 화면에서 시작한 사람은 첫 화면에 같은 칸 `GoalGrid`) · `/home` `/rank` `/group` `/my` 탭 · `/checkin` 인증샷(사이트 안 카메라 `CameraBox`) · `/checkin-done` 완료+카드 · `/settings` · `/mochi` 요정 꾸미기 · `/clip` 내 영상(`?week=`) · `/event` 연말 2+1(12월만) · `/2027` 새해 운동 미리 시작 홍보(혜택 없음, 링크로만) · `/move`(토스판만: 옛 웹→토스 옮기기 코드 받기, 웹은 첫 화면으로) · `/poked` 찌르기 알림 착지(찌른 사람 인증샷 + 둘 비교) · `/year` 나의 1년 카드(12월 올해·1월 작년, 홈 확인 창 `YearCardAsk`·마이 탭 링크) · `/admin` 운영자(그룹 사진 영상 시제품 `/clip?group=1`) · `/terms` `/privacy` · `/debug/photo` `/debug/video` 진단용.
