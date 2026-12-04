# 했냐 (HAENYA)

@AGENTS.md

## 답변 언어 (가장 중요)

- 사용자에게 하는 답변은 **반드시 한국어**로 쓴다. 영어로 답하지 않는다.
- 전문 용어는 쉬운 말로 풀어서 설명하고, 필요하면 예시를 든다. 사용자는 개발 지식이 많지 않다.
- 코드·파일명·명령어는 그대로 두되, 무엇인지 한국어로 덧붙인다.

친구 그룹 운동 인증 + 서로 찌르기 서비스. 2027-01-01 웹(PWA) 오픈, 이후 같은 코드로 iOS/안드로이드.
원본 문서: "했냐 MVP 개발 지시서"(Claude Docs), "했냐 디자인 가이드라인 v0.1"(PDF, 2026.11).

## 스택과 원칙

- Expo SDK 58 + Expo Router(`src/app/`) + TypeScript. Supabase(Auth/DB/Storage). 웹은 `expo export --platform web` 정적 결과(`dist/`)를 Cloudflare Workers(`haenya`, 2026-12~)에 배포. 옛 Pages는 옛 주소 넘겨주기용.
- 비즈니스 규칙(하루 1회, 날짜 판정, 찌르기 제한. 그룹 인원 제한은 2026-12-03에 풀었다)은 반드시 Supabase DB 함수와 RLS에 둔다. 화면은 얇게.
- 플랫폼별로 다른 코드(카카오 공유, 이미지 저장)는 `*.web.ts` / `*.native.ts`로 분리.
- 시간대는 항상 Asia/Seoul. 하루 기준은 새벽 3시(03:00 이전은 전날). 그래서 주간 리셋도 실제로는 월요일 03시(사용자 확인 완료).
- Supabase는 새 프로젝트. 기존 312goal(저장소의 `312goal/` 폴더, 옛 Supabase 프로젝트)과 완전히 별개 — 섞지 않는다.
- 사용자는 개발 지식이 많지 않다. 각 작업 끝에 직접 확인하는 방법을 한국어로 알려줄 것.
- 이 환경에서는 api.expo.dev가 막혀 있어 `npx expo install`은 `EXPO_OFFLINE=1`을 붙여 실행한다.

## 라우트

| 경로 | 파일 | 단계 |
|---|---|---|
| `/` 일반 랜딩 | `src/app/index.tsx` | STAGE 7 |
| `/join/[code]` 초대 랜딩 | `src/app/join/[code].tsx` | STAGE 3 |
| `/login` 시작하기: 성·이름·4자리·약관 (기기 등록) | `src/app/login.tsx` | STAGE 3 |
| `/restore` 나 이미 있어: 이름 + 4자리로 되찾기 | `src/app/restore.tsx` | STAGE 3 |
| `/auth/kakao` 카카오 로그인 후 돌아오는 곳 (보조) | `src/app/auth/kakao.tsx` | STAGE 3 |
| `/joined` 그룹 합류 확인 + 내 목표(보기만) | `src/app/joined.tsx` | STAGE 3 |
| `/terms` `/privacy` 약관 (초안은 STAGE 8) | `src/app/terms.tsx`, `privacy.tsx` | STAGE 3·8 |
| `/create-group` | `src/app/create-group.tsx` | STAGE 3 |
| `/onboarding` 0번째 인증, 홈 화면 추가 안내 | `src/app/onboarding.tsx` | STAGE 7 |
| `/home` `/group` `/my` (탭) | `src/app/(tabs)/` | STAGE 4·6 |
| `/checkin` 인증샷 남기기 (사이트 안 카메라) | `src/app/checkin.tsx` | STAGE 4 |
| `/checkin-done` 인증 완료 + 스티커 카드 | `src/app/checkin-done.tsx` | STAGE 5 |
| `/settings` | `src/app/settings.tsx` | STAGE 6 |
| `/clip` 내 영상 (올해 인증샷 한 번에) | `src/app/clip.tsx` | 2026-11-24 |
| `/event` 연말 2+1 이벤트 포스터 (로그인 없이 볼 수 있음) | `src/app/event.tsx` | 2026-12-01 |
| `/?join=코드` 토스판 초대 링크 입구 → `/join/코드` | `src/app/index.tsx` | 2026-12-02 |
| `/mochi` 내 요정(했나요정) 꾸미기, `?first=1` 처음 만들기 | `src/app/mochi.tsx` | 2026-12-03 |

`/join/*`은 `/join/[code]` 화면: Workers는 `worker/index.ts`가 `dist/join-code.html`(빌드 때 만든 사본)을 내주고, 옛 Pages는 `public/_redirects`.

로그인 = **기기 등록 + 이름·숫자 4자리로 되찾기** (사용자 확정 2026-11-09. 카카오 로그인은 나중에 확대용으로 남김):
- 시작하기(`/login`): 성·이름·숫자 4자리·약관 한 화면 → `registerDevice()`(`src/lib/device-auth.ts`): `/api/register`가 가짜 이메일(무작위@users.haenya.app)+비밀번호를 주고 `supabase.auth.signUp`. 이 브라우저는 계속 자동 로그인.
- 다른 그룹 계정으로 로그인된 채 초대 링크를 열면: 막지 않고 이 그룹 동그라미를 보여준다 → 누르면 이 브라우저에서만 로그아웃(`signOut({scope:'local'})`) 후 내 자리로.
- 초대 링크 화면에 멤버 이름 동그라미가 바로 보인다 → 누르면 `/restore?code=&user=`로 숫자 입력, 4자리를 다 누르면 자동으로 들어간다.
- **초대 코드 없이(`/restore`, 사용자 결정 2026-11-24):** 그룹 목록(`restore_groups`: 이름·인원, 누구나 볼 수 있음 — 사용자가 감수)에서 고르기 → 멤버 동그라미(`restore_candidates_by_group`) → 4자리 → `/home`. 초대 코드는 안 돌려주므로 목록으로는 **되찾기만**(새 가입·미리 만든 자리 첫 입장은 초대 링크로만). "초대 링크·코드로 찾기"로 예전 방식.
- 나 이미 있어(`/restore?code=`): 초대 코드로 멤버 목록(`restore_candidates`) → 이름 고르고 4자리 → `/api/restore`가 DB `verify_pin`(5번 틀리면 15분 잠금)으로 확인 → 같은 비밀번호를 다시 만들어 `signInWithPassword`.
- 비밀번호 = HMAC-SHA256(Cloudflare Secret `HAENYA_AUTH_SECRET`, 이메일). Workers와 옛 Pages의 비밀값은 **서로 다르다**(2026-12 옮길 때 새로 만듦, 옛 값은 아무도 모름). 그래도 되찾기는 된다: 서버가 숫자 확인 뒤 새 비밀번호를 `verify_pin`/`claim_account`의 `p_password`로 넘기면 DB(`sync_login_password`, 내부용)가 계정 비밀번호를 그 값으로 맞춘다(다른 기기 로그인은 안 풀림). 관리자 열쇠를 서버에 두지 않으려고 이렇게 했다. 비밀값을 바꾸면 모두 다음 로그인 때 한 번 되찾기가 필요해지니 바꾸지 말 것.
- 숫자 4자리는 `user_pins`(bcrypt, 앱에서 직접 접근 불가). 그룹장이 `reset_member_pin`으로 임시 숫자 발급 → 그 멤버는 들어오면 새 숫자를 정해야 한다(`is_temp`).
- 이름은 성(`family_name`)·이름(`given_name`) 따로. 화면·찌르기에는 이름만(`displayName()`, 보드의 nickname = 이름). `nickname`은 성+이름 전체.
- Supabase 설정: 이메일 로그인 ON, **"Confirm email" OFF** 여야 가입이 된다(사용자가 대시보드에서).
- 같은 휴대폰이라도 카톡 브라우저·Safari·홈 화면 아이콘은 저장소가 따로라 각자 처음 한 번 되찾기가 필요하다. 기기 특징으로 추측해 자동 연결(핑거프린팅)은 하지 않는다(오인식·개인정보).
- **미리 만든 멤버 자리**(2026-11-10~): 운영자가 만든 계정(`profiles.is_placeholder`, 숫자 없음). 초대 링크 동그라미 → "처음 왔다" + [나 맞다] → `/api/claim`(`functions/api/claim.ts`, DB `claim_account`: 초대 코드 + 그 그룹의 숫자 없는 미리 만든 자리일 때만) → 로그인 → 프로필 미완성이라 `/login`에서 성·이름·숫자·약관. 숫자를 정하면(`set_my_pin`) 자리 표시가 풀리고 이후엔 보통 되찾기. 만들 때는 실서버 `/api/register` + Supabase signUp(비밀값을 몰라도 됨) 후 SQL로 is_placeholder·group_members.
- 카카오(예전 방식, 보조): `signInWithKakao`(`src/lib/auth.web.ts`) → `/auth/kakao` → `functions/api/kakao-token.ts` → `signInWithIdToken`. 되찾기 화면에서 카카오 계정만 "카카오로 이어가기"로 쓴다.
`/api/*`는 Cloudflare에서만 돌아서 로컬 `npm run web`으로는 가입·되찾기를 끝까지 테스트할 수 없다(배포 주소에서 테스트).
프로필 미완성(약관·성이름·4자리, 임시 숫자) → `/login`, 초대 링크로 왔으면 → `/join/[code]`(자동 합류 → `/joined`), 그룹 있으면 `/home`, 없으면 `/create-group`.
**주의(실제 서버 전체 점검에서 찾은 문제):**
- 스택 아래 깔린 화면도 로그인 상태가 바뀌면 다시 그려진다 → `<Redirect>`는 반드시 `useScreenFocused()`가 true일 때만(`src/lib/useScreenFocused.ts`). 안 그러면 가입 순간 첫 화면이 /login으로 보내 버린다.
- `SessionProvider`는 겹친 읽기 중 **마지막 요청만** 반영한다(가입 직후의 느린 "미완성" 읽기가 늦게 도착해 덮어쓰던 문제).
- 전체 점검 스크립트(실서버, 아이폰 화면 흉내): 가입→그룹 만들기→0번째 인증→인증샷→스토리 카드→초대 합류→반응→되찾기(틀림/맞음)→그룹장 초기화→임시 숫자→새 숫자→탈퇴. 테스트 계정은 성 '테'로 만들고 끝나면 `delete_user_account`로 지운다.
로그인 상태·프로필·내 그룹은 `useSession()`으로 읽는다. 탭 화면은 로그인+약관+그룹이 없으면 들어올 수 없다.

## 디자인 규칙 (가이드라인 요약)

**토큰은 `src/theme.ts`만 쓴다.** 하드코딩한 색·폰트·크기 금지. 새 값이 필요하면 theme.ts에 먼저 추가.

컨셉: 크게. 단호하게. 놀리듯이. 단톡방 한마디를 화면으로 옮긴 꾸미지 않은 포스터. **한 화면, 한 문장** — 모든 화면은 한 문장으로 요약돼야 한다. 새 화면 검사 질문: "오늘 했냐?"에 바로 답할 수 있는가.

- 색: 크림 70 · 검정 20 · 빨강 10. 빨강은 화면에서 가장 중요한 한 곳에만("했냐?", "했다.", 찌르기).
  - 빨강 `#E0361C` 글자는 크림 위 24px 이상만. 작은 빨간 글자는 `textRed #C4250F`.
  - 회색 `#9A948A`은 24px 이상(큰 숫자의 남은 부분 `/3`, 취소선 이름). 작은 보조 문구는 `bodyGray #5E5950`.
  - 순백(#FFF) 바탕 금지, 항상 크림. 파랑·초록 등 다른 강조색 금지. 빨강 바탕에 빨강 계열 금지.
- 글꼴: Black Han Sans(제목·숫자·버튼, 굵기 1종) + Gothic A1(본문 400/600/800). 한 화면에서 가장 큰 글자와 가장 작은 글자 차이 10배 이상. 중간 크기만 나열하면 실패.
  - 헤드라인 150px·행간 0.85·자간 -4% / 진행 숫자 92px / 순위 이름 32px / 버튼 20–22px / 문장 Gothic 800 15px / 섹션 라벨 Gothic 800 12px 자간 2px / 보조 Gothic 600 12px.
- 레이아웃: 설계 기준 390×844, 웹/데스크톱은 가운데 정렬 + 양옆 크림. 좌우 여백 20px, 간격 4의 배수. 큰 구획 6px 검정 선, 순위 행 1.5px 선. 헤드라인은 화면 폭을 넘칠 만큼 크게, 왼쪽 정렬. 버튼은 화면 아래쪽. 터치 영역 최소 44px.
  - 상단 한 줄: 그룹명 · 주차. 최상단 가장 큰 요소 1개. 주 버튼 화면당 1개. 하단 메뉴: 홈 · 그룹 · 마이 — 휴대폰 밝게/어둡게 설정을 따른다(사용자 요청 2026-11-10, 주소창과 어울리게): 밝게=크림 바(화면과 사이 선 없음)+지금 탭 검정 블록, 어둡게=검정 바. 웹은 메뉴 아래 띠(html 배경)도 같은 색. `app.json` userInterfaceStyle automatic.
- 모서리 0, 그림자 0, 그라데이션 0. 둥근 카드 반복 금지. 일러스트·캐릭터·이모지 장식 금지.
- 강조는 이 셋만: 빨강 블록(가장 중요한 행동 하나), 형광펜 밑줄 `#F3C8BE`(나 자신), 빨간 취소선(무소식 친구).
- 버튼: 주(검정 블록·크림 글자·→) / 보조(검정 테두리) / 찌르기(빨강 블록·검정 글자, 무소식 친구 옆에만). `src/components/Button.tsx`.
- 순위 행 3상태: 기본 / 나(형광펜) / 무소식 3일 이상(회색 취소선 + "N일째 무소식" + 찌르기).
- **모찌 캐릭터(사용자 확정 2026-12-03)**: 인증 그림용 캐릭터는 웹·토스 둘 다 쓴다 — "일러스트·캐릭터 금지"와 "그라데이션 0"의 예외(모찌에만). 아래 "모찌 캐릭터 인증".
- 앱 아이콘(사용자 확정, 시안 C): 빨강 바탕 + 약올리는 남자 얼굴(곁눈질·치켜올린 눈썹·메롱). 원본 `assets/brand/icon.svg`, 카카오용 `assets/brand/kakao-icon-128.png`. 화면 안에서는 여전히 일러스트 금지 — 아이콘만 예외.
- 이름 동그라미(사용자 확정): 되찾기용 멤버 아이콘은 원형(`NameCircle`, `MemberCircles`) — "모서리 0" 원칙의 예외. 검정 원 + 크림 이름, 카카오 계정은 테두리만.
- 워드마크: "했냐?"(물음표까지 로고), 최소 22px, 사방 여백 "했" 폭의 절반 이상. 윤곽선·그림자·기울여 늘리기·다른 글꼴 금지. 문장 속 서비스명은 물음표 없이 "했냐".

### 스티커 (인증샷 위 정보)

사진과 섞이지 않게 단색 블록 스티커. 기울기 -6°~+3°, 7개 이하. 사진 위 반투명 글자 금지.

| 스티커 | 스타일 | 위치/규칙 |
|---|---|---|
| 했다. | 빨강 · -5° | 가장 큼, 화면 폭 60% 이상 |
| 2/3 | 검정 · 0° | 이번 주 진행, "했다." 바로 아래 |
| 성우, 이번 주 두 번째 | 크림 · +2° | 이름과 한 줄 메모 |
| 했냐? | 크림 · -3° | 왼쪽 위 고정, 로고 |
| 운동 4인방 · W02 | 검정 · 0° | 오른쪽 위, 그룹과 주차 |
| 1월 14일 목 · 7:42 | 크림 · 0° | 왼쪽 아래, 날짜 없으면 "날짜 미확인" |
| 너도 했냐 → | 빨강 · 0° | 오른쪽 아래, 외부 공유용 유입 문구 |

### 공유 카드

| 카드 | 크기 | 채널 | 규칙 |
|---|---|---|---|
| 재촉 카드 | 1200×1200 | 카톡 | 빨강 바탕 전체 + "○○야 했냐?". 대상 이름·주간 횟수·무소식 일수 가능(그룹 내부). 아래 띠는 "했냐고."(로고 대신 한 번 더 재촉, 사용자 결정. 카톡 메시지에 했냐 아이콘·버튼이 따로 있음) |
| 나 했다 카드 | 1200×1200 | 카톡 | 스토리·인증과 같은 구성, 정사각형 |
| 스토리·인증 | 1080×1920 | 인스타 | 본인 기록만. 다른 멤버 이름·수치 금지 |
| 스토리·주간 결산 | 1080×1920 | 인스타 | 검정 바탕. 그룹 합계만, 뒤처진 멤버 비노출 |

모든 외부 카드 아래 띠에 워드마크 + 유입 문구("너도 했냐", "너네 그룹도 했냐").

### 문구 (친구한테 하는 말투)

반말, 짧게, 마침표로 끊는다. 놀리는 대상은 "안 한 행동"이지 사람이 아니다. 망신은 그룹 안에서만.

| 상황 | 이렇게 | 이렇게 쓰지 않는다 |
|---|---|---|
| 홈 인사 | 성우. 이번 주 아직 두 번. | 안녕하세요 성우님! 오늘도 화이팅하세요 :) |
| 인증 완료 | 했다. 한 번 남았다. | 인증이 성공적으로 완료되었습니다. |
| 무소식 | 5일째 무소식 | 민지님은 운동을 하지 않고 있습니다 |
| 재촉 카드 | 민지야 했냐? 다들 기다리는 중. | 외모·성격 비난 |
| 과거 사진 거절 | 오늘 찍은 사진만 된다. | 오류가 발생했습니다 (코드 403) |
| 날짜 미확인 | 날짜 미확인 | 부정 인증이 의심됩니다 |
| 하루 중복 | 오늘은 이미 했다. 사진만 저장할게. | 하루 1회만 인증 가능합니다. |
| 초대 | 너도 했냐? | 지금 가입하고 건강한 습관을 만들어보세요! |

쓰는 것: 마침표, 반말, 숫자, 이름. 줄이는 것: 느낌표, 존댓말, "~하세요". 쓰지 않는 것: 이모지, 외모·체중 언급, 욕설.

## 인증샷 (STAGE 4)

- **사이트 안 카메라(사용자 요청 2026-12-03)**: 화면 이름 "인증샷 남기기", **한 화면에 다 들어오게**(아이폰 Safari 확인 후 다시 짬): 제목 줄(오른쪽 ✕ 닫기) / `CameraBox`(`src/components/CameraBox.web.tsx`, 브라우저 getUserMedia, 4:5, 높이 = 창 높이 − 318px로 맞추고 폭은 4:5대로 가운데) / 오늘 뭐 했냐(작은 요정 4칸) / ☑ 타인에게 사진 숨기기 + 오른쪽 "앨범에서 →" / 주 버튼 [찍기](찍은 뒤엔 [이걸로 올린다]). 네모 위 동그란 아이콘 2개: 왼쪽 직전 사진 겹치기(꺼지면 사선, 두 아이콘 같은 색 검정 원·크림 선), 오른쪽 앞뒤 바꾸기(기기에 기억). 찍은 뒤엔 네모 오른쪽 위 "다시 찍기".
  **확대**(사용자 요청 2026-12-03): 두 손가락으로 벌리기 또는 네모 아래 가운데 "1x" 버튼(누를 때마다 1→2→3, 0.5배가 되는 기기면 0.5부터). 기기가 렌즈 확대(`zoom`)를 주면 그걸(안드로이드 크롬 등), 아니면(아이폰 등) 화면을 키우고 찍을 때 가운데를 잘라 낸다(확대할수록 사진 해상도는 낮아짐). 앞뒤 바꾸면 1x로. 페이지 자체 확대는 네모 위에서 막는다.
  직전 내 인증샷을 35% 진하기로 겹쳐 같은 자리에서 찍게 한다(나중에 몸 변화 타임랩스, 겹친 사진은 저장 안 됨, 앞 카메라는 거울처럼 보이는 그대로 저장). 촬영 시각은 셔터 누른 순간이라 날짜 미확인이 안 생김. 카메라를 못 열면 네모 안 "기본 카메라로 찍기"(`[찍기]`도 그쪽으로). 웹은 창 크기를 읽은 뒤에 네모를 그린다(미리 그려 둔 페이지와 크기가 다르면 예전 크기가 남는 문제). 앱(native) `CameraBox.tsx`는 기본 카메라 버튼만(앱 카메라는 2단계).

- 흐름: `pickPhoto`(지금 찍기=capture / 앨범) → `preparePhoto`(`src/lib/photo.web.ts`: EXIF 촬영 시각 읽기 → 긴 변 1600px JPEG로 다시 그림) → `submitCheckin`(`src/lib/checkin.ts`: 오늘 사진인지 먼저 거름 → Storage 업로드 → `submit_checkin` → 거절되면 사진 삭제) → `/checkin-done`.
- canvas로 다시 그려서 **EXIF가 전부 빠진다(GPS 포함)**. 테스트로 확인함. EXIF 읽기는 `exifr/dist/lite.esm.mjs` — lite는 `pick` 옵션을 쓰면 오류가 나니 쓰지 말 것.
- **실기기 확인(2026.11, 아이폰 카톡·Safari):** "지금 찍기" 사진은 아이폰이 촬영 시각·위치를 지워서 넘긴다. 앨범 사진은 EXIF(촬영 시각·위치)가 그대로 온다.
  → 카메라 모드 + EXIF 날짜 없음 + 파일 생성 시각(lastModified)이 10분 안이면 그 시각을 촬영 시각으로 쓴다(`takenAtSource: 'capture'`). 앨범인데 EXIF 없으면 "날짜 미확인".
- 진단용 숨은 화면 `/debug/photo`: 고른 사진의 메타정보를 서버에 보내지 않고 보여준다.
- 날짜 계산은 `src/lib/dates.ts`(DB와 같은 규칙). 화면·사전 확인용이고 최종 판정은 DB.
- 홈은 `group_week_board`를 화면에 올 때마다 다시 읽는다(useFocusEffect). 이번 주 순위는 이번 주 횟수 순, 그룹 탭은 최근 4주 순위.
- 찌르기는 지금 문장+링크 공유. 재촉 카드 이미지는 STAGE 5. 앱(native)의 사진·로그인은 2단계.

## 공유 카드 (STAGE 5)

- 카드는 canvas로 직접 그린다(`src/lib/cards.web.ts`): 인증 스토리 1080×1920(`makeStoryCard`), 나 했다 1200×1200(`makeDidSquareCard`), 재촉 1200×1200(`makeNudgeCard`). 글꼴은 그리기 전에 `document.fonts.load`로 불러온다.
- 카톡: Kakao JS SDK 2.8.4(`src/lib/kakao.web.ts`, integrity 고정) → `Share.uploadImage`로 카드 올림 → `Share.sendDefault` 피드. 링크는 `/home`. 키는 `EXPO_PUBLIC_KAKAO_JS_KEY`(공개 값).
  카카오 콘솔: JavaScript SDK 도메인 + **제품 링크 관리 → 웹 도메인**에 사이트 주소가 있어야 한다.
- **사파리 등 카톡 밖 브라우저:** 카드 만들기·올리기를 기다린 뒤 `sendDefault`를 부르면 "사람이 누른 순간"이 지나 아이폰이 카톡을 못 열고 talk-apps.kakao.com "카카오톡이 실행되지 않나요?" 화면이 뜬다(사용자 제보 2026-11-10).
  → 준비가 끝나면 `KakaoSendSheet`("카드 준비됐다." + 미리보기 + [카톡으로 보내기])를 띄우고, 그 버튼을 누르는 순간 바로 `sendDefault`(`src/lib/kakao.web.ts`의 `kakaoPendingStore`). 카톡 안 브라우저(UA에 KAKAOTALK)는 문제없어서 바로 보낸다. 취소하면 `Error('CANCELLED')`.
  다른 창(찌르기 창 등) 위에 띄우면 뒤에 숨으니, 먼저 그 창을 닫는다.
- 인스타: Web Share API로 파일 공유(`src/lib/share.web.ts`), 안 되면(카톡 인앱 등) `SaveImageSheet`로 이미지를 띄우고 "길게 눌러 저장" 안내.
- 이름 부르기는 받침에 따라 `callName()`(민지야/고은아), 순서는 `ordinalWord()`(첫/두/세 번째) — `src/lib/korean.ts`.

## 그룹·마이·설정 (STAGE 6)

- 그룹 탭: `group_week_board`(순위 = rank) + 이번 주 checkins + 서명 URL(`src/lib/photos.ts`, 1시간) + reactions(본인만 넣고 뺌). 사진 누르면 `PhotoViewer`.
- 마이 탭: `my_stats` + **내 잔디**(사용자 확정 2026-12-03, 52주 칸과 내 사진 격자를 대신함, `src/components/MyWall.tsx`): 달력처럼 한 줄 = 한 주(월~일, 들어온 주가 맨 위·이번 주가 맨 아래, 6줄 넘으면 잔디만 따로 스크롤되고 처음엔 맨 아래), 칸 = 그날 인증샷(작은 사진, 여러 장이면 오른쪽 아래 숫자) **위에 빨간 도장 "했"(속이 빈 빨간 원 + 빨간 글자, 사진을 가리지 않게)**(토스판 "완료" — 동그라미는 "모서리 0"의 예외), 사진을 지운 날(비공개)은 검정 칸 + 도장, 오늘은 빨간 테두리, 줄 끝 = 그 주 횟수(달성 주는 검정 블록, `my_weeks`). 도장용 날짜는 `my_tab.days`(올해 인정된 날). 칸을 누르면 `PhotoViewer`(내 사진 전부, 눌러서 지우기 `deleteCheckin`). 내 사진은 전부 보여준다(사용자 결정: 쌓이는 게 보상).
- **작은 사진**(2026-11-10~): 인증할 때 긴 변 480px `…_t.jpg`(`thumbOf`)도 같이 올리고, 격자·작은 줄은 그걸 `LazyImage`(웹: `<img loading="lazy">`, 화면 가까이 올 때만 받음)로. 작은 사진이 없는 예전 인증은 큰 사진으로 대신. 지울 때 둘 다 지운다.
- 설정: 닉네임·내 목표(보기만, 2026-12-04~)·(그룹장) 그룹 이름·초대 링크·로그아웃·그룹 나가기·회원 탈퇴. 위험한 동작은 두 번 눌러야 실행. 저장 버튼은 바꾼 칸 아래에만 나타난다.
- 삭제 순서: **사진 파일 먼저(Storage API) → DB 함수**(`src/lib/account.ts`). Supabase는 SQL로 storage.objects를 못 지우게 막는다(protect_objects_delete).
- DB: `leave_group`, `delete_my_account`(사용자용) / `release_membership`, `delete_user_account`, `kakao_unlink_target`(내부·서버 전용, authenticated 실행 권한 회수). 그룹장이 나가면 다음 멤버에게, 마지막이면 그룹 삭제.
- **주의:** Supabase는 새 함수에 authenticated 실행 권한을 자동으로 준다 → 내부용 함수는 schema.sql 끝의 revoke 목록에 꼭 추가.
- 카카오 연결 해제 웹훅: `functions/api/kakao-unlink.ts`. Cloudflare Secret `KAKAO_ADMIN_KEY`, `SUPABASE_SERVICE_ROLE_KEY` + 카카오 콘솔 웹훅 URL `https://haenya.pages.dev/api/kakao-unlink` 이 있어야 동작(없으면 503).

## 온보딩·결산·미리보기 (STAGE 7)

- 합류 직후(`/joined` → `/onboarding`), 그룹 만든 직후(만들었다 → 다음): 0번째 인증 — `public/sample-checkin.jpg`로 스티커 카드 체험, DB 기록 없음.
- **홈 화면 추가 안내는 넣지 않는다**(사용자 결정 2026-11-10: 앱 단계에서 다룬다. 아이폰은 웹이 버튼으로 홈 화면에 추가할 방법이 없음). 안내 화면·이어가기 링크 화면은 지웠다.
  DB의 `create_transfer_token`/`redeem_transfer_token`(1회용 이어가기 열쇠)은 앱 단계에서 쓸 수 있게 남겨둠(지금 앱에서 안 씀).
- 웹 앱 설정 파일 `/api/manifest`(이름·아이콘·색, 시작 주소 /home)와 애플 웹앱 메타 태그는 그대로(브라우저 메뉴로 직접 추가하는 사람용).
- 월요일 홈 맨 위: 지난주 결산(`group_week_summary`) + 주간 결산 스토리 카드(`makeWeeklyCard`, 검정 바탕, 그룹 합계만).
- 링크 미리보기: `+html.tsx`의 og 태그 + `public/og.png`(1200×630). 카톡은 미리보기를 캐시하니 바꾸면 카카오 "공유 디버거"로 캐시를 지워야 한다.

## 배포 마무리 (STAGE 8)

- 약관·개인정보처리방침: `src/app/terms.tsx`, `privacy.tsx`(시행일 2027-01-01). 방침은 개인정보보호위원회 작성지침 항목 순서(0~14번, 2026-11-10 다시 씀) — 모으는 것·맡기는 곳·지우는 시점이 바뀌면 같이 고친다(예: 소식의 지난 줄은 그룹이 없어질 때까지 이름과 함께 남는다고 적혀 있음). 책임자 천성우 / jrchun1@naver.com(사용자 확정). 오픈 전 전문가 검토 권장.
- DB 휴면 방지: `.github/workflows/haenya-keepalive.yml`(매일 06:17 KST, 공개 키로 읽기 1회). GitHub 예약 실행은 **main에 이 파일이 있어야** 돈다.
- **312goal 2026 이어서 시험하기(사용자 결정 2026-11-10, 앞의 "이관 안 함"을 바꿈):** 그룹 `312_2026`(지금 이름 `건강모임_2026`, 초대 코드 FB8SHE98 — 실제 운영 모임, 멤버 6명. 2026-12-02에 시험용 모임 `312`·`뭔데`와 그 계정들은 지움)에 미리 만든 자리 5개(천·호·밤·혁·고, 천이 그룹장). 옛 사이트 누적(11-10 기준 천115·호108·밤106·혁58/120·고37)을 `season_results`(group_id·user_id 연결)에 두고 **시즌 누적 = 이전 기록 + 했냐 인증**(`group_week_board`, `submit_checkin`이 그 해 season_results를 더함). 2027년엔 자동으로 0부터. 날짜 기록은 없어서 52주 칸·4주 순위는 넘어온 날부터.
- **"주간 목표 없음" 그룹 옵션(사용자 결정 2026-11-10):** `groups.weekly_goal` null = 연간 목표만(설정 → 그룹 설정 체크). 옛 312goal처럼: 순위 = 각자 올해 목표 대비 %(DB rank), 홈 큰 숫자 = 올해 누적/목표 + "연도 대비 N회 앞섰다/모자라다"(`src/lib/season.ts`, 오늘까지 있어야 할 횟수 = 목표×경과일/365), 52주 칸 = 한 번이라도 한 주, 스티커·카드 숫자 = 올해 누적/목표, 주간 결산 카드는 숨김. 건강모임_2026이 이 모드.
- 속도: DB 서버 preconnect + 글꼴 CSS가 첫 화면을 막지 않게(`media=print` → 다 받으면 `all`, 인라인 스크립트로 전환. React는 문자열 onLoad를 지우므로 쓰지 말 것).

## 전체 점검에서 고친 것 (2026-11-10) — 다시 만들지 말 것

- **로그인 상태 읽기 실패 ≠ 프로필 없음**(`src/lib/session.tsx`): 프로필·그룹·숫자 중 하나라도 못 읽으면 "미완성"으로 치지 않고 다시 읽는다(읽을 때까지 "불러오는 중"). 예전엔 인터넷이 잠깐 끊기면 멀쩡한 계정이 이름·숫자 다시 정하는 화면으로 갔다.
- **로그아웃은 이 브라우저만**(`signOut({ scope: 'local' })`): 기본값은 모든 기기 로그아웃이라 Safari에서 나가면 카톡 브라우저도 풀렸다. 계정을 바꿀 때는 `s.signOut()`을 기다린 뒤 이동(안 그러면 다음 화면이 예전 계정으로 튕긴다).
- **빈 자리가 있는 그룹**: 로그인한(그룹 없는) 사람이 초대 링크로 와도 바로 새 멤버로 넣지 않고 "혹시 이 중에 너 있어?"를 먼저 묻는다(같은 사람이 둘 되는 것 방지). 초대 화면에서 "처음이야. 참여하기"로 가입한 사람은 `?fresh=1`로 돌아와 바로 합류.
- DB: 내 사진 40장 제한 제거(전부 보여주기로 한 결정과 어긋났음) / `group_members` 직접 삭제 권한 회수(나가기는 `leave_group`으로만 — 그룹장 넘기기·인증 정리) / 찌른 횟수·주간 결산에 "얘들아"도 포함(`group_nudges` 조회 정책 추가).
- 카카오 연결 해제 웹훅도 작은 사진(`_t.jpg`)까지 지운다. 큰·작은 사진은 동시에 올린다. `/settings`·`/checkin`은 로그인 없이 주소로 들어오면 갈 곳으로 보낸다.

## 웹 공통 함정 (2026-12-03 점검에서 고침) — 다시 만들지 말 것

- **주소 뒤 `?값`으로 첫 글자를 바꾸지 말 것**: 미리 만든 HTML에는 `?first=1` 같은 값이 없어서 첫 화면 글자가 달라지면 React 오류(#418)가 나고 통째로 다시 그린다. 그런 글자는 `useHydrated()`(`src/lib/useHydrated.ts`)가 true일 때만(`/mochi`, `/login` 버튼). `/restore`는 처음 빈 값으로 시작해 effect에서 읽는 방식.
- **없는 주소**: `src/app/+not-found.tsx`(웹 "없는 화면이다." / 토스 "없는 화면이에요"). 빌드 때 `fix-web-assets.mjs`가 `404.html`로 복사하고 Worker는 `not_found_handling: "404-page"`(예전 SPA 방식은 첫 화면 HTML을 대신 내줘서 #418 + Expo 기본 영어 화면·주소 목록이 보였다).
- **한글 줄바꿈**: `+html.tsx`의 `body{word-break:keep-all}` — 지우면 "홈 화 / 면"처럼 단어 중간에서 끊긴다.
- **되찾기 그룹 목록**(`restore_groups`): 토스 계정만 있는 그룹은 뺀다(웹에서 되찾을 사람이 없고 이름이 공개되면 안 됨). 그룹이 8개를 넘으면 이름으로 찾는 칸.
- **주 버튼이 첫 화면 밖으로 밀리면** `Screen`의 `footer`(화면 아래에 붙는 칸, 내용은 위에서 스크롤)를 쓴다: 초대 화면 [참여하기], 인증 완료 [카톡]·[스토리]. 초대 제목은 한 줄 "너도 했냐?"(`fitHeadline` + `useHeadlineWidth`로 375·360 폭에서도 한 줄). 인증 완료는 카드 높이 = 창 높이 − 380, 요정은 사진을 숨겼을 때만 카드 옆(스티커 가리지 않게), "나중에, 홈으로"는 오른쪽 위 ✕. 390×692·375×600에서 확인.
- 홈 찌르기 안내: 다른 사람은 다 했고 나만 안 했으면 "다들 했다. 너만 남았다."(예전엔 "오늘은 다 했다."로 잘못 나왔다).

## 완결성 점검 2차 (2026-12-03, 8~26번) — 다시 만들지 말 것

- 인증 화면: 운동을 안 고르면 [이걸로 올린다]가 꺼진 채 "운동부터 골라."(오류 문장으로 버튼이 밀리던 문제). 카메라 네모 높이 = 창 높이 − 나머지(제목·운동·버튼)를 **실제로 재서** 뺀다(토스판은 칸이 커서 고정값 318이면 [찍기]가 잘렸다).
- 하단 메뉴는 컴퓨터에서도 390px 가운데(`tabBar.ts`). 토스판 안 고른 탭 글자는 `bodyGray`.
- 혼자인 그룹 홈·그룹 만든 직후: [카톡으로 초대하기] = 초대 카드(`makeInviteCard` 1200×1200) → `sendInviteCard`(`src/lib/inviteShare.ts`, 토스판은 토스 링크·공유 창). 카드가 안 되면 링크 복사.
- 초대 화면 "○○의 초대"는 이름만(DB `get_invite_preview.owner_nickname` = given_name).
- 내 영상 알림은 올해 사진 **5장부터**. 마이 연말 예상은 내 시작일부터 **14일 지나야**(그 전엔 "연말 예상은 2주 뒤부터").
- 공유 카드 주차는 "W49" 대신 `weekShort` "12월 1주"(화면 "12월 첫째 주"와 같은 기준).
- 설정: 내 정보 / 그룹 / 계정 / 정보(약관·방침·문의 jrchun1@naver.com·버전) 묶음. 묶음 안은 선 없이 간격만. "내 인증 지우기" 안내 칸은 뺐다.
- 목표 −/+ 가운데 숫자는 눌러서 바로 입력(`Stepper`, 다 쓰면 범위 안으로).
- 첫 화면(웹·토스): 소개 아래 샘플 인증 카드(`SampleCard`, `public/sample-checkin.jpg`). "HAENYA" 글자는 뺐다.
- 토스판 전용 토큰(웹판은 예전 값과 같음): `color.panel/panelText`(월요일 결산 칸), `color.checkLine`·`radius.check`·`line.check`(체크 상자), `color.meTag`·`radius.photo`(사진 격자), `line.selected`(고른 운동·몸 색 칸 테두리 — `line.box`가 토스판 0이라 안 보였다), `type.tab`(그룹 탭 전환 글자). 토스판 순위 줄은 모든 줄에 안쪽 여백(나 줄 바탕이 여백 밖으로 안 나가게). 토스판 구획 띠 위아래 여백을 줄여 홈이 692px에 맞게.

## 탭 이동 속도 (사용자 요청으로 개선)

- 탭마다 **요청 1번**: `group_tab(gid)`, `my_tab(gid)`(jsonb 묶음, security invoker라 RLS 그대로) → `src/lib/tabData.ts`.
- **임시 저장**(`src/lib/cache.ts`): 다시 열면 바로 그리고 뒤에서 새로 받는다(`useCache` + `fetchInto`). 로그아웃·탈퇴 시 비움.
- **사진 주소 재사용**(`src/lib/photos.ts`): 서명 URL을 50분 재사용 → 다시 열어도 사진이 깜빡이거나 다시 내려받지 않음.
- 홈이 뜨면 `router.prefetch('/group'|'/my')` + 두 탭 데이터를 미리 받아 둔다.
- 처음 받기 전에는 0 같은 가짜 숫자 대신 "불러오는 중."을 보여준다.
- 측정(실서버): 탭 내용 0.02~0.06초, 사진 0.02~0.08초 (전에는 1.2~3.4초 + 사진 깜빡임).

## 탭 스크롤 최소화 (사용자 확정 2026-11-10)

- 목표: 12명·사진 20장이어도 탭마다 한 화면(인원 제한은 2026-12-03에 풀림 — 사람이 많으면 순위·사진은 스크롤).
- 홈: 이번 주 순위 **최대 4줄**(상위 4명, 내가 밖이면 상위 3명 + 나) + "외 N명 더 보기" → 그 자리에서 펼침(같은 이번 주 기준, 그룹 탭 4주 순위로 보내지 않음). 순위 줄 높이 44px.
- 찌르기: 무소식 기준이 아니라 **오늘 아직 안 한 멤버 중에서 직접 고른다**(홈 빨강 버튼 → `PokePicker`). 하루 1번 제한은 DB. 3일 이상 무소식 취소선 표시는 그대로.
  - 제한은 **같은 사람에게 하루 1번**(`nudges` unique). 다른 사람은 각각 따로 찌를 수 있다. 찌르기 창을 열 때 `my_nudges_today(gid)`로 오늘 찌른 사람을 읽어 "찔렀다" 표시(새로고침해도 유지).
  - **오늘 내가 인증해야 찌를 수 있다**(사용자 결정 2026-11-10): `send_nudge`·`send_group_nudge`가 오늘 인정 인증이 없으면 `CHECKIN_FIRST`. 홈은 인증 전엔 빨강 버튼 대신 "너부터 인증하면 찌를 수 있다."
  - **기록은 실제로 보냈을 때만**(사용자 제보 2026-11-10): 카드 준비 → [카톡으로 보내기]를 눌러 보낸 뒤에 `send_nudge`/`send_group_nudge`. 취소·공유 창 닫기 = "안 보냈다. 안 찔렀다."(기록 없음). 카톡 앱 안에서 대화방 고르기를 취소한 것까지는 알 수 없다.
  - 찌르기·"나 했다" 카톡 링크는 `/home`이 아니라 **그룹 초대 주소** `/join/{code}`: 이미 그 그룹이면 바로 홈으로, 카톡 브라우저에 다른 그룹(예전) 계정이 남아 있으면 내 자리 고르기(사용자 제보: 예전 그룹 화면이 뜸).
  - 맨 위 **"얘들아"(다 같이 찌르기, 사용자 요청 2026-11-10)**: 오늘 안 한 사람 전부를 한 장으로 — 단톡방용. `send_group_nudge(gid)`, 한 사람이 그룹마다 하루 1번(`group_nudges` 표, 사람별 찌르기와 따로 셈). 카드: "얘들아 했냐?" + "N명 · 오늘 아직 안 했다. 이름들"(길면 "외 N명").
- **홈은 웹 화면 높이에 맞춘다(사용자 요청 2026-11-11):** 아이폰 Safari는 주소창·아래 막대 때문에 보이는 높이가 약 690px(설계 844가 아님). 그래서 홈만 제목 124px·큰 숫자 76px·순위 줄 36px. 구획은 6px 검정 선 + 제목 줄로 나눈다: 인증 버튼(+ 바로 아래 찌르기 안내 문장) / 순위(제목 줄 오른쪽에 "외 N명 더 보기") / 소식. 인증한 날은 [한 장 더][찌르기 · N명] 반반. 홈에 뭘 더 넣으면 390×692에서 소식 2줄까지 보이는지 확인.
- 그룹 탭: **A안** — 그룹 이름 아래 [순위] [이번 주 사진 N] 전환, 사진 4칸 격자, 초대는 오른쪽 위 "초대 →".

## 그룹 소식 (사용자 결정 2026-11-10)

- 그룹에서 일어난 일을 한 줄씩: **재미**(인증 "했다. 올해 N번째. 찔리고 N시간 만에", 찌르기 "이번 주 N번째", 얘들아, 50회마다, 목표 달성, 순위 역전, 3·7·14·30일째 무소식) + **감시**(그룹장의 숫자 초기화=빨간 글씨, 올해 목표 변경, 인증 삭제, 날짜 미확인, 이름 변경, 그룹 이름·주간 목표 변경, 합류·나감·그룹장 변경·빈 자리 첫 입장).
- 위치: 그룹 탭 [순위] [사진 N] [소식] + 홈 맨 아래 최신 2줄(누르면 그룹 탭 소식. 홈 여백을 줄여 한 화면에 맞춤).
- **기록은 DB가 남긴다**(`group_events`, `log_event` — 함수·트리거 안에서. 앱은 못 쓰고, 아무도 못 지운다). 이름은 그때 이름을 `data`에 같이 저장. 문장은 `src/lib/feed.ts`의 `feedText`(새 종류를 DB에 추가하면 여기도. 모르는 종류는 건너뜀).
- 읽기 `group_feed(gid)`: 읽을 때 무소식 줄을 빠진 만큼 채운다(예약 작업이 없어서. 그 날 새벽 3시 시각으로 적고 `dedupe`로 중복 방지). 아직 아무도 안 들어온 자리는 무소식에서 뺀다.
- 주의: 나가기·그룹 삭제로 한꺼번에 지워지는 인증은 "인증 삭제"로 적지 않는다(`haenya.bulk` 표시 + 그룹이 없으면 `log_event`가 그냥 돌아옴 — 안 그러면 그룹 삭제가 오류로 막힌다).
- 당사자에게 따로 알림은 없음(소식에만 — 사용자 결정). 만들기 전 일은 채우지 않음.

## 사진 보기 (사용자 확정 2026-11-11)

- `PhotoViewer`(사진 앨범 방식): 사진을 화면 전체(잘리지 않게)에. 바탕은 휴대폰 밝게/어둡게 설정을 따른다(밝게=크림·검정 글자, 어둡게=검정·크림 글자 — 주소창과 같은 색). 위 가운데 이름(굵게)·날짜(작게), 오른쪽 위 작은 ✕. 큰 버튼 없음.
  - 목록 전체(`photos`)와 누른 사진(`startId`)을 넘긴다. 그룹 탭 = 이번 주 사진 전체, 마이 탭 = 내 사진.
  - 좌우로 밀어 앞뒤 사진: 가로 ScrollView `pagingEnabled`(웹에서는 브라우저 기본 scroll-snap → 손가락 따라 부드럽다). 앞뒤 2장만 실제로 그림.
  - 아래 작은 사진 줄(36×48): 지금 사진은 크림 테두리, 자동으로 가운데로. 누르면 그 사진으로. 컴퓨터는 ←/→·Esc.
  - 아이폰 흉내 터치 테스트로 확인: 밀면 정확히 한 장씩 맞춰 멈춘다.
- 내 사진이면(마이 탭, **그룹 탭 사진의 내 것도** — 사용자 요청 2026-11-11) 아래 작은 글자 "이 인증 지우기" → 한 번 더 눌러야 지움. **횟수가 걸린 사진**(그날 인정된 단 한 장)이면 대신 "횟수도 뺄까?" → [횟수도 뺀다](예전처럼 인증 삭제) / [사진만 지운다] / [그만](사용자 요청 2026-11-11). 사진만 지우면 Storage 파일을 지우고 DB `remove_checkin_photo` → `checkins.photo_removed = true`(기록·횟수는 남고 사진 목록 `group_tab`·`my_tab`에서 빠짐) + 소식 `photo_remove`("…인증 사진을 지웠다. 횟수는 그대로.", 감시용). 사진만 저장된 것·같은 날 다른 사진이 있으면 횟수가 안 변하니 묻지 않는다. 지워도 보기는 그대로(다음 사진이 그 자리에), 마지막 한 장이면 닫힘.
- **이모지 반응은 화면에서 뺐다.** DB `reactions` 표와 `group_tab`의 reactions 칸은 남아 있음(나중에 다시 쓸 수 있게).

## 내 영상 (사용자 요청 2026-11-24)

- 올해 내 인증샷(이 그룹, 사진 지운 것 제외)을 오래된 순으로: 시작(이름 · "한 장씩 본다.") → 사진마다 했다. + 올해 N/목표(인정된 사진마다 +1, 같은 날 두 번째는 "그날 한 장 더") → 끝(누적 큰 숫자 + 했냐? 띠 "너도 했냐 →"). 본인 기록만.
- 사진 한 장 0.5초(많으면 줄여 전체 20초 안팎, 최소 0.2초). `src/lib/clip.web.ts`.
- 화면에서 재생하는 순간을 그대로 녹화(canvas 720×1280 → MediaRecorder, 아이폰은 mp4). 끝까지 보면 [영상 저장] → 공유 시트(비디오 저장·인스타) / 컴퓨터는 내려받기 / 카톡 안은 "다른 브라우저로 열기" 안내.
- 데이터는 `my_tab` 그대로(DB 변경 없음). 사진은 fetch로 받아 앞쪽 5장만 풀어 둔다(메모리).
- 홈 아래 알림 `ClipToast`(형광펜 분홍 + 검정 테두리, 둘째 줄 "다시 보려면 마이 → 내 영상 보기." — 사용자 확정 2026-11-24): 하루 한 번(localStorage), 올해 사진 1장 이상일 때, 8초 뒤 사라짐. 마이 탭 "내 인증샷" 옆 "내 영상 보기 →". 내 것만 볼 수 있다.

## 내 시작일 · 쉬운 말 (사용자 결정 2026-12-03)

- **내 시작일**(`group_week_board.start_date`, `submit_checkin.start_date`): 그해 이전 기록(`season_results`)이 있으면 1월 1일, 아니면 1월 1일과 들어온 날 중 늦은 날. 연말 예상(`my_stats.projected`)과 "앞섬/모자람"(`seasonPace(..., startDate)`)을 이 날부터 연말까지로 계산한다(늦게 온 사람이 첫날부터 "N회 모자람"을 보던 문제).
- 올해 목표 제안: 그룹 만들기·합류 확인 화면은 기본 목표를 연말까지 남은 날만큼 줄여서 보여준다(`suggestSeasonGoal`, 10 단위, 최소 10. 12월이면 10, 1월 중순이면 140).
- 마이: 올해 0번이면 연말 예상 대신 "아직 0번. 첫 인증부터."
- 화면 말: 주차는 "W49" 대신 "12월 첫째 주"(`weekName`, 목요일이 속한 달 기준), "시즌" 대신 "2026년·올해", 순위 설명 "지난 4주 중 주 N회 채운 주가 많은 순". 공유 카드 스티커의 W번호(`weekLabel`)는 자리가 좁아 그대로.
- 토스판 잔디 칸은 둥글게(`radius.cell`, 웹판 0).

## 모찌 캐릭터 인증 (사용자 결정 2026-12-03)

- **이름은 "했나요정"**(사용자 결정 2026-12-03, 웹·토스 둘 다): 화면 문장에선 줄여서 "요정"("요정만 보여주기", "내 요정 꾸미기"). 코드·DB 이름은 `mochi` 그대로. 이 문서의 "모찌" = 했나요정.
- **처음 한 번 만들기**: 가입 직후(`/joined`·그룹 만들기 → `/mochi?first=1&next=/onboarding` → 0번째 인증), 이미 쓰던 사람은 홈이 한 번 `/mochi?first=1`을 띄운다(`needsMochiIntro`, `src/lib/mochiIntro.ts`: 프로필 mochi 없음 + 이 기기에서 안 봄). 저장하거나 "나중에"를 누르면 기기에 기억(`mochi-intro`). "아무 색이나"(`randomAvatar`) 버튼.

토스판에서 모두 한 그룹에 넣을 때 인증샷 부담을 낮추려고. 그룹 인원 12명 제한도 같은 날 풀었다.
- **모찌**(`src/lib/mochi.ts`): 말랑한 한 덩어리 + 머리띠. SVG 문자열 하나(`mochiSvg`)로 그린다 → 화면 `Mochi`(웹 `Mochi.web.tsx`는 `<img>` data 주소, 앱은 `react-native-svg` SvgXml). 외곽선은 "진한 색으로 크게 한 번 → 몸 색으로 덮기"라 팔·다리가 몸에 붙은 곳에 선이 안 생긴다.
- 꾸미기 2가지(`/mochi`, 마이 탭 "내 모찌"·설정·인증 화면에서 들어감): 몸 색 = 그라데이션 모양 4가지(배에서 퍼짐·위에서 아래·비스듬히·머리에 빛) + 시작색·끝색 / 머리띠 색. 색은 연속 팔레트 막대(`ColorStrip`, 누르거나 끌기)에서. 저장은 `profiles.mochi`(jsonb, 200자 이하). 없으면 기본 모찌.
- 운동 4가지(근력·러닝·요가·홈트) = 포즈 4가지. **인증마다 고른다**(미리 골라져 있지 않음, 안 고르면 "뭐 했는지 먼저 골라.") → `checkins.exercise`. 소식 인증 줄에 "요가." 같이.
- **사진 공개는 인증마다 고르기, 처음 기본 "모찌만"**(화면은 체크 상자 "타인에게 사진 숨기기" 하나 + 한 줄 설명, 사용자 요청 2026-12-03)(이후 마지막 선택을 기기에 기억, `src/lib/prefs.ts`) → `checkins.photo_public`. 예전 인증은 공개(true) 그대로.
  - false면 그룹 탭 사진 칸·사진 보기에 모찌만(그 날 운동 포즈). `group_tab`은 남의 숨긴 인증의 `photo_path`를 null로 주고, **저장소 권한도 막는다**(`checkins_photos_select`: 내 폴더이거나 `checkin_photo_visible` = 공개 인증 + 같은 그룹. 작은 사진도 같은 규칙).
  - 내 것은 계속 사진이 보인다. 사진 보기 아래 "사진도 보여주기 / 사진 숨기기"로 나중에 바꾼다(`set_checkin_photo_public`). 그룹 탭에서 내 숨긴 인증은 남이 보는 대로 모찌 + "사진 나만".
  - **공개 사진에는 요정을 안 붙인다**(사용자 요청 2026-12-03, 예전처럼 사진만): 그룹·마이 사진 칸, 사진 보기 아래 줄, 인증 완료 화면 모두. 요정은 사진을 숨긴 인증에만(인증 완료 화면도 숨겼을 때만 카드 옆에).
- 공유 카드(나 했다·스토리)는 본인이 고른 공유라 사진 그대로.

## 목표 고정 · 첫 주 (사용자 결정 2026-12-04)

- **목표는 모두 주 3회 · 올해 150**(늦게 오면 연말까지 남은 날만큼, 10 단위·최소 10). DB `default_season_goal()`이 정하고 `create_group`(받는 목표 값은 무시, 예전 앱 호환용)·`join_group`이 쓴다. 앱은 목표 칸을 못 바꾼다(groups는 이름만 update 권한, group_members.season_goal 권한 회수). 그룹 만들기·합류 확인·설정은 목표를 보여주기만.
  - 건강모임_2026은 2026년 동안 예전 설정(주간 목표 없음·각자 목표) 그대로. **2027-01-01에 주 3회·150으로 맞춘다**(운영자가 SQL: `weekly_goal = 3`, 멤버 `season_goal = 150`). "주간 목표 없음" 화면 코드는 그때까지 남김.
- **첫 4주는 이번 주 순위**: `group_week_board.rank_by` = `week`(그룹이 생긴 주부터 끝난 주가 4주 미만 → 이번 주 횟수 순) / `recent4`(지난 4주 중 채운 주) / `season`(연간 목표만 그룹). 그룹 탭 값 "N번" + 안내, 홈 캡션 `captionFirst`.
- **첫 인증 전 안내 2장**(`src/components/CheckinIntro.tsx`, `/checkin`): 올해 사진·인정 날이 하나도 없고 이 기기에서 안 봤으면(`checkin-intro`) 카메라 대신 먼저. 1장 뭘 찍을지(예시 3칸, 그림 없음) · 2장 "찍을수록 영상이 길어진다"(빨리감기 영상 약속 + 같은 자리 팁). 건너뛰기 가능.
- **홈 첫 주 할 일**: 들어온 지 7일 안 + [첫 인증][친구 1명] 중 남은 게 있으면, 순위 아래(혼자 안내 자리)에 체크 2줄(`CheckItem`) + 초대 안 했으면 [카톡으로 초대하기]. 둘 다 하면 사라진다.

## 연말 2+1 이벤트 (사용자 결정 2026-12-01)

- 2026-12-01 ~ 12-31, **이틀 연속 인증하면 둘째 날 +1**(연속 2·4·6…일째마다, 하루 쉬면 처음부터). 12-01이 연속 첫날(그 전 기록은 안 봄). 처음 안은 "1.5회"였는데 소수점 때문에 "2+1"로 바꿨다(평균은 같음).
- **올해 누적(season_count)에만** 더한다. 이번 주 횟수·주간 달성·52주 칸·최근 4주 순위는 실제 횟수 그대로.
- DB `event_bonus(gid)`가 인증 기록에서 그때그때 센다(저장 안 함 → 중간 인증을 지우면 저절로 다시 맞춰짐). `group_week_board`·`submit_checkin`(새 칸 `bonus`)의 누적에 더하고, `group_tab`·`my_tab` 사진마다 `bonus`, `my_tab.bonus` = 내 보너스 합계. 보너스로 한 번에 2가 올라도 목표 달성·50회 소식이 빠지지 않게 "넘었는지"로 본다. 소식 인증 줄에 "2+1 보너스."
- 화면: 보너스 받은 인증엔 **황금별**(`BonusStar`, 검정 블록 위 `color.gold` — 사용자 요청으로 강조색 예외, 이 별에만), 사진 격자 왼쪽 위·사진 보기 제목 아래·인증 완료 화면. 홈 오른쪽 위가 기간 동안 "★ 연말 2+1 →"(→ `/event`). 기간은 `src/lib/event.ts`.
- `/event`: 헬스장 전단 같은 포스터(빨강 머리 + 거대한 2+1, 2회→3회, 규칙, 예시 한 주, 내 보너스, 떼어 가는 꼬리) + [단톡방에 포스터 던지기](`makeEventCard` 1200×1200 → 카톡, 링크 `/event`).
- 2027년엔 날짜 범위 밖이라 저절로 꺼진다(누적도 1월 1일 0부터).

## DB (Supabase)

- 프로젝트: `https://hfnwadutbowgxrosnypz.supabase.co`. 스키마는 `docs/schema.sql` 하나(재실행 안전).
- **DB 반영은 Claude가 직접 한다**: `bash scripts/db-apply.sh`(schema.sql 전체 적용), `bash scripts/db-apply.sh "select ..."`(확인용 SQL).
  Supabase 관리 API(api.supabase.com)를 쓰고, 토큰은 Claude 작업 환경("312goal")에 저장돼 프록시가 자동으로 붙인다. 사용자에게 SQL 붙여넣기를 시키지 않는다.
  적용 전에 `docs/db-test/run.sh`로 로컬 검증부터. 다른 Supabase 프로젝트(기존 312goal)는 건드리지 않는다.
- 함수가 돌려주는 칸을 바꾸면 `create or replace`가 실패하므로 그 앞에 `drop function if exists`를 둔다.
- 앱은 테이블에 직접 쓰지 않고 함수를 부른다: `create_group`, `join_group`, `get_invite_preview`(비로그인 가능), `submit_checkin`, `send_nudge`.
- 화면용 집계: `group_week_board`(이번 주 보드·순위·무소식 일수), `my_stats`, `my_weeks`(52주 칸), `group_week_summary`(주간 결산).
- 직접 쓰기는 이것만 허용: profiles(본인), groups 이름·목표(그룹장), group_members.season_goal·나가기(본인), checkins 삭제(본인), reactions(본인), push_tokens(본인).
- 함수 오류 코드(`PHOTO_NOT_TODAY`, `ALREADY_NUDGED`, `GROUP_FULL` 등) → 문구는 `src/lib/errors.ts`. 새 코드를 만들면 둘 다 고친다.
- 랭킹(B안, 사용자 확정, 첫 4주는 이번 주 횟수 — 위 "목표 고정 · 첫 주"): `rank_weeks` = 최근 끝난 4주(4주 전~지난주) 중 주간 목표를 채운 주 수(0~4, 연속 아니어도 됨). 높은 순, 같으면 시즌 누적 많은 순. 이번 주는 진행 중이라 넣지 않는다. (`streak_weeks` 연속 달성 주 수는 마이 화면 참고용으로만 남김)
- 스키마를 바꾸면 `docs/db-test/run.sh`로 로컬 Postgres에서 검증한다.
- 환경변수: `.env.example` → `.env.local` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).

## 배포 (Cloudflare Workers, 2026-12~)

- Worker `haenya` → https://haenya.woongstudio.com (예비 workers.dev 주소, 계정 56c12d77403c9e5d75ef71350ae5aad4). 설정은 `wrangler.jsonc`(정적 파일 `dist/` + 진입점 `worker/index.ts`). 같은 계정의 Pages `312goal` 프로젝트는 별개 — 건드리지 않는다.
- 자동 배포: Workers Builds가 GitHub `jrchun/312goal`의 **main**을 보고, 기준 폴더 `haenya`, 감시 경로 `haenya/*`, 빌드 `npm run build:web`, 배포 `npx wrangler@4 deploy`. 빌드 환경 변수(화면에 들어가는 공개 값): EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, EXPO_PUBLIC_SITE_URL(=새 주소), EXPO_PUBLIC_KAKAO_REST_KEY, EXPO_PUBLIC_KAKAO_JS_KEY, NODE_VERSION=22.
- 서버가 쓰는 공개 값은 `wrangler.jsonc`의 vars(배포 때 덮어씀). 비밀값(Secret)은 Worker에 따로: HAENYA_AUTH_SECRET(만들 때 무작위로 생성, 아무도 모름). 카카오 로그인용 KAKAO_CLIENT_SECRET, 연결 해제 웹훅용 KAKAO_ADMIN_KEY·SUPABASE_SERVICE_ROLE_KEY는 아직 없음(카카오 계정 사용자 0명).
- 서버 코드는 `functions/api/*.ts` 그대로(Pages 형식 `onRequestGet/Post`). `worker/index.ts`가 `/api/<이름>`을 그 파일로 연결한다 — 새 API를 만들면 여기 목록에도 추가.
- `/api/*`는 Cloudflare에서만 돈다. 로컬은 `npm run build:web` 후 `npx wrangler@4 dev`(비밀값은 `.dev.vars`, git에 안 올라감).
- **옛 주소 haenya.pages.dev(Pages 프로젝트 `haenya`)**: 같은 main을 계속 빌드한다(예전 설정 그대로). 할 일은 `functions/_middleware.ts`로 새 주소로 넘기는 것뿐(환경 변수 `CANONICAL_ORIGIN`). `/api/*`는 안 넘겨서 예전 비밀값으로도 계속 돈다.
- Cloudflare(Pages)는 `node_modules`라는 이름의 폴더를 올리지 않는다 → `build:web`이 `scripts/fix-web-assets.mjs`로 `dist/assets/node_modules`를 `assets/_m`으로 옮긴다.
- 웹 글꼴: 제목 Black Han Sans는 직접 올린 `public/fonts/black-han-sans.woff2`(한글 전체 185KB, preload + font-display:block — 얇은 기본 글꼴로 보였다가 굵게 바뀌던 문제, 사용자 제보 2026-11-10), 본문 Gothic A1은 Google Fonts(`src/app/+html.tsx`). 앱은 폰트 파일(`src/lib/fonts.native.ts`). 스타일에는 `...font.display`처럼 펼쳐 쓴다(웹은 굵기를 fontWeight로).
- `+html.tsx`는 `useServerDocumentContext()`의 headNodes·bodyNodes를 꼭 넣는다(빠지면 JS·스타일이 안 들어가 화면이 깨짐).
- Claude는 Cloudflare MCP(`execute`, Workers·Workers Builds·도메인)와 프록시 토큰(api.cloudflare.com, Pages만)으로 설정·배포 상태를 확인한다.
- 새 주소·옛 주소 모두 카카오 콘솔(플랫폼 Web, JS SDK 도메인, 제품 링크 웹 도메인, Redirect URI)과 Supabase Redirect URLs에 등록돼 있다(2026-12-02). 주소를 늘리면 둘 다에 추가해야 카톡 공유·카카오 로그인이 된다.
  Supabase 로그인 설정 변경은 Claude가 직접 못 한다(안전장치) → 사용자가 대시보드에서.

## 앱 허브 연결 (2026-11-25)

- 앱 허브(https://hub.woongstudio.com)가 하루 한 번 `/app.json`(`public/app.json`: 이름·설명·상태)·`/api/health`(`functions/api/health.ts`)·`/og.png`를 읽어 카드로 보여 준다. 형식은 app_starter `docs/HUB.md`.
- 2026-12-02 허브 줄을 새 주소 `https://haenya.woongstudio.com`으로 옮겼다. 허브 설정 `OWNER_HOSTS`의 `haenya.pages.dev`는 이제 빼도 된다.
- 큰 기능을 바꾸면 `public/app.json`의 `updatedAt`을 그날로.

## 새 주소로 옮기기: haenya.woongstudio.com (2026-12-02 옮김)

사용자가 `woongstudio.com`을 샀다(같은 Cloudflare 계정). **2027-01-01 오픈 전에** 옮긴다. 옮기면서 Pages → Workers로 바꿨다(위 "배포").
- **브라우저 저장소는 주소마다 따로**라, 모든 사람이 새 주소에서 이름 + 숫자 4자리로 한 번 되찾기를 해야 한다(홈 화면 아이콘도 새로 추가). 새 주소의 첫 되찾기 때 비밀번호가 새 비밀값으로 맞춰지고, 옛 주소 로그인은 풀리지 않는다.
- 넘겨주기 장치 `functions/_middleware.ts`(옛 Pages에서만 돈다): 환경 변수 `CANONICAL_ORIGIN`이 있을 때만 `haenya.pages.dev`의 화면 주소(GET)를 새 주소로 301. `/api/*`와 `/app.json`은 안 넘김.

순서(★ 사람):
1. (끝, 12-02) Worker `haenya` + Workers Builds 연결 + 사용자 지정 도메인 `haenya.woongstudio.com`(wrangler.jsonc routes, DNS 자동) + 새 HAENYA_AUTH_SECRET. 실서버 점검: 가입·그룹 만들기·홈·다른 브라우저 되찾기·건강모임 초대 화면 OK.
2. (끝, 12-02 사용자) 카카오 콘솔: 플랫폼 Web 사이트 도메인, JavaScript SDK 도메인, 제품 링크 관리 › 웹 도메인, 카카오 로그인 Redirect URI(`/auth/kakao`)에 `https://haenya.woongstudio.com` **추가**(옛 주소는 지우지 않는다). **카톡 공유(찌르기·나 했다)가 이게 있어야 된다.**
3. (끝, 12-02 사용자) Supabase › Authentication › URL Configuration: Redirect URLs에 `https://haenya.woongstudio.com/**` 추가, Site URL을 새 주소로(카카오 로그인용, 보조).
4. (끝, 12-02) 옛 Pages 환경 변수 `CANONICAL_ORIGIN` = `https://haenya.woongstudio.com` → 다시 배포. 옛 주소 화면(`/`, `/home`, `/join/코드`, `/restore?…`)은 301로 새 주소, `/api/*`·`/app.json`은 그대로 확인.
5. (끝, 12-02) 새 주소에서 `Kakao.Share.uploadImage` 성공(등록 안 된 workers.dev는 "domain mismatched"로 거절 — 대조 확인). 허브 줄 새 주소로 옮김(replaced). 아이폰 사이트 안 카메라로 인증샷 찍기는 사용자가 확인(12-03). 남은 것: 실제 폰에서 카톡 보내기, 카카오 "공유 디버거"로 미리보기 캐시 지우기(★, 선택).
6. 멤버들에게 "새 주소에서 이름 + 숫자로 한 번 들어와 달라" 안내(건강모임_2026).

## 2027 방향 (사용자와 정리 2026-12-02)

- **카카오 로그인은 다시 넣지 않는다**: 낯선 링크의 카카오 로그인이 오히려 피싱처럼 보인다(사용자 판단). 이름 + 숫자 4자리 유지. 찌르기는 카톡 카드 공유라 상대 카카오 계정이 필요 없다.
- **토스 미니앱(앱인토스)으로 1월 중순 출시 목표**, 웹과 DB 공유. 할 일·확인한 규칙은 `docs/toss-miniapp.md`. 토스 공식 플러그인 `ait@apps-in-toss`가 `.claude/settings.json`에 등록돼 있다.
- **2026 나의 1년 카드(월중 작업 예정)**: 스토리 1080×1920, 큰 숫자 올해 누적/목표 + 1~12월 달력(월요일 시작, 3열×4줄), 인증한 날 칸은 그날 사진(작은 사진 `_t.jpg`). 2026년은 했냐 시작(11-10) 전 날짜가 없어 숫자 위주(옛 사이트 누적은 "날짜 없음"으로 한 줄). 시안은 천성우 실제 기록으로 만들어 봄.
- 미룸: 그룹 잔디(디자인 더 필요), 그룹 여러 개 들기, 오픈 그룹(시즌제 자동 배정, 푸시가 있어야), 운동 외 활동 "뭘 했냐" 한 단어.

## 토스 미니앱판 (2026-12-02 1차 시작, 자세히는 `docs/toss-miniapp.md`)

- 같은 코드, 빌드만 따로: `npm run build:ait` → `haenya.ait`(EXPO_PUBLIC_TARGET=toss, `dist-toss/`). 나중에 별도 앱으로 떼어 낼 수 있게(사용자 결정 2026-12-02):
  **토스판에서 달라야 하는 것은 `src/toss/`에 같은 경로의 파일로 만든다** → 토스 빌드 때 `metro.config.js`가 원래 파일 대신 끼운다(예: `src/lib/kakao.web.ts` → `src/toss/lib/kakao.ts`). 새로 만들면 `src/toss/_check.ts`에 한 줄. 토스 SDK는 `src/toss/sdk.ts`에서만.
  `src/app/`·`+html`은 못 갈아 끼우니 작은 차이만 `IS_TOSS`, 큰 차이는 부품(`src/components/`)으로 빼서 갈아 끼운다. 목록·떼어 내는 법: `docs/toss-miniapp.md` "코드 구조".
- 토스판 규칙: 로그인 화면 없음(토스 식별키 자동 로그인 `/api/toss-login`, 계정 `t…@toss.haenya.app`, 숫자 4자리 없음), 웹 계정 되찾기 길 없음, 라이트 모드만, 확대 금지, 공유 링크는 토스 링크(`intoss://haenya?join=코드`)만 — 웹 주소로 보내면 검수 반려.
- **토스판 이름·말투(사용자 결정 2026-12-02): 서비스 이름 "했나요?", 문구는 해요체**(토스 화면 글 가이드). 화면 문구는 `src/copy/<화면>.ts`(웹판 반말)에서 가져다 쓰고, 토스판은 `src/toss/copy/<화면>.ts`(해요체)로 갈아 끼운다. **화면에 문구를 새로 넣으면 두 파일 다**(빠지면 `npm run typecheck` 오류). 약관·방침 본문은 `src/components/docs/`(토스판 `src/toss/components/docs/`).
- **토스판 화면 모양 = B안 "TDS 뼈대 + 했나요 포인트"(사용자 결정 2026-12-03)**: 흰 바탕·연회색 칸·둥근 모서리·떠 있는 하단 메뉴 + 빨강·큰 제목은 유지. 웹판 디자인 규칙(모서리 0 등)은 웹판에만 적용. 토큰 `src/toss/theme.ts`, 부품 `src/toss/components/`(Button·RankRow·Rule·PokePicker·HomeProgress·BonusStar), `src/toss/lib/tabBar.ts`. 구분선·칸 바탕은 `color.line`·`color.surface`·`radius`·`line.box` 토큰으로(웹판에서는 예전 값과 같음). 자세히 `docs/toss-miniapp.md` "토스판 디자인".
- 웹판 화면을 고칠 때 토스판이 같이 바뀐다. 웹 전용 문구(예: "웹에서 바로 시작")·기능(카카오·홈 화면 추가)은 `IS_TOSS`로 가린다.

## 명령

```bash
npm run web          # 개발 서버 (브라우저)
npm run build:web    # 정적 export → dist/
npm run build:ait    # 토스 미니앱 번들 → haenya.ait
AIT_API_KEY=proxy-injected npm run deploy:ait -- -m "메모"  # 콘솔에 올리기(테스트용 QR 생김)
bash scripts/test-toss-login.sh  # /api/toss-login 점검
npm run typecheck    # 타입 검사
npx serve dist       # export 결과 확인
```
