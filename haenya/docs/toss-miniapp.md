# 토스 미니앱(앱인토스) 출시 준비

2026-12-02 대화에서 정리. 목표: **2027년 1월 중순**에 "토스용 했냐"를 토스 앱 안 미니앱으로 출시한다.
웹(haenya.woongstudio.com)은 그대로 운영하고 **DB(Supabase)는 같이 쓴다**. 진짜 앱(앱스토어)은 위젯이 꼭 필요해질 때로 미룬다.

## 도구

- Claude Code 플러그인 `ait@apps-in-toss`(토스 공식, `toss/apps-in-toss-harness`)가 `haenya/.claude/settings.json`에 등록돼 있다.
  - 문서 MCP `ait-docs`(개발자 문서 검색), 콘솔 MCP `ait-console`(미니앱 등록·푸시 문구·번들 올리기, **사용자 토스 계정 로그인 승인 필요**), 기술(new-miniapp, launch, design, ux-writing, debug, test-on-device 등).
  - 클라우드 세션에서 콘솔 MCP 로그인이 안 되면 사용자 컴퓨터의 Claude Code에서 쓴다.
- 문서는 `.md`를 붙이면 그대로 읽힌다: `https://developers-apps-in-toss.toss.im/llms.txt`(목차). 작업 환경 "312goal" 네트워크에 `developers-apps-in-toss.toss.im`, `techchat-apps-in-toss.toss.im` 허용해 둠.

## 공식 문서로 확인한 규칙 (2026-12-02)

| 항목 | 규칙 | 했냐에 주는 영향 |
|---|---|---|
| 로그인 | 미니앱 안 로그인은 **토스 로그인만**. 다른 로그인 금지(서비스 오픈 정책 2-3) | 이름+숫자 4자리 로그인 화면은 토스판에서 못 쓴다 |
| 사용자 식별키 | `getAnonymousKey()` — 로그인 화면·사업자 등록 없이 사람마다 고정 키. 기기 바꿔도 같음. 서버 로그인은 "인증 코드 교환"(mTLS) | **토스판 로그인 = 식별키 자동 로그인**(추천) |
| 바깥 이동 | 자사 웹사이트로 이동·렌더링 금지, iframe 금지, **공유 링크가 자사 웹사이트로 가면 안 됨** | 초대·찌르기 링크는 `getTossShareLink`(intoss:// → https 링크, OG 이미지 지정 가능, 카톡으로 보낼 수 있음) |
| 렌더링 | CSR/SSG만(SSR 금지), HTTPS·wss만, `eval` 금지 | `expo export` 정적 결과라 맞음 |
| 화면 | 토스 내비게이션 바 필수(자체 로고 추가 금지), **라이트 모드만**, 확대 제스처 끄기, 들어오자마자 창 띄우기 금지, 비속어·은어·과도한 유행어 금지 | 하단 메뉴 어둡게 모드 끄기, 위쪽 여백 재배치. 반말은 검수 때 지적 가능성 |
| 사진 | SDK `openCamera`/`getPhotos`는 dataUri만 줌(**촬영 시각 없음**) | 카메라 = 오늘로 인정, 앨범 = 날짜 미확인. 웹 `<input type=file>`이 EXIF째 되는지 테스트앱에서 확인 |
| 푸시 | **기능성 메시지만**(이용 유도·리텐션 금지), 템플릿 검수 2~3일, 해요체, 제목 7자·본문 25자, 알림 동의 필요, `x-anon-key`로 특정 사용자에게 발송 가능, 참고 요금 건당 9.9원(지금은 수수료 없음) | 찌르기 푸시가 "기능성"으로 인정되는지가 관건 |
| 사업자 | 출시엔 불필요. 토스 로그인·인앱 결제·토스페이·프로모션·비즈월렛에만 필요 | 식별키 방식이면 사업자 없이 시작 가능 |
| 기타 | 번들(.ait) 100MB 이하, 앱 검수 영업일 2~3일, 서버↔토스 API는 mTLS, 외부 서버 CORS에 미니앱 Origin 추가 | Workers는 `mtls_certificates` 바인딩으로 인증서를 쓸 수 있다 |

## 할 일

### ★ 사용자가 먼저
1. 앱인토스 콘솔 가입 → 워크스페이스 만들기 → 미니앱 등록(이름 "했냐", 비게임).
2. (선택) 클라우드 세션에서 콘솔 MCP 로그인 승인. 안 되면 내 컴퓨터 Claude Code에서.
3. 결정: 웹 계정과 토스 계정을 **따로 둔다(추천)** / 잇는다(토스 채널톡에 "자체 로그인"으로 보는지 먼저 문의).

### 코드 구조: 한 코드 + 토스판 파일 따로 (사용자 결정 2026-12-02)

지금은 웹과 같이 고치고, 나중에 언제든 별도 앱으로 떼어 낼 수 있게 한다. 통째 복사는 안 한다(같은 수정을 두 번 하게 돼서).

- **토스판에서 달라야 하는 것은 `src/toss/`에 모은다.** `src/` 아래와 같은 경로에 파일을 두면 토스 빌드 때 원래 파일 대신 쓴다
  (`metro.config.js`가 갈아 끼움. 파일 이름의 `.web`/`.native`는 빼고 맞춘다. 웹 빌드는 `src/toss/`를 안 본다).

  | 토스판 파일 | 원래(웹) 파일 | 다른 점 |
  |---|---|---|
  | `src/toss/lib/autoLogin.ts` | `src/lib/autoLogin.ts` | 들어오자마자 토스 식별키 로그인 (웹: 없음) |
  | `src/toss/lib/device-auth.ts` | `src/lib/device-auth.ts` | "가입" = 토스 로그인. 숫자 되찾기·빈 자리 들어가기 없음 |
  | `src/toss/lib/invite.ts` | `src/lib/invite.ts` | 서버 주소 고정, 초대 = 토스 링크, 화면엔 "초대 코드 …" |
  | `src/toss/lib/kakao.ts` | `src/lib/kakao.web.ts` | 카카오 SDK 대신 휴대폰 공유 창(카드 그림+문장+토스 링크) |
  | `src/toss/lib/share.ts` | `src/lib/share.web.ts` | 공유 창 안 되면 토스 SDK로 휴대폰에 저장 |
  | `src/toss/lib/useScheme.ts` | `src/lib/useScheme.ts` | 항상 밝게 |
  | `src/toss/components/Landing.tsx` | `src/components/Landing.tsx` | 첫 화면: 토스 링크 입구(?join=, ?go=event), [시작하기] |

  | `src/toss/copy/*.ts` | `src/copy/*.ts` | **화면 문구 전부**: 해요체 + 서비스 이름 "했나요?" (아래 "토스판 말투") |
  | `src/toss/components/docs/terms.tsx`·`privacy.tsx` | `src/components/docs/…` | 약관·개인정보처리방침(토스 식별값, 토스에 맡기는 일, 해요체) |
  | `src/toss/theme.ts` | `src/theme.ts` | **화면 모양 B안**(아래 "토스판 디자인"): 흰 바탕·토스 글자색·연회색 칸·둥근 모서리, 제목 72px |
  | `src/toss/components/Button.tsx` | `src/components/Button.tsx` | 둥근 56px 버튼, 글자 가운데·화살표 없음. 주=빨강, 보조=연회색, 찌르기=작은 빨강 |
  | `src/toss/components/RankRow.tsx` | `src/components/RankRow.tsx` | 이름 동그라미 + 이름 + 숫자(TDS 목록 줄 모양), 나 = 연한 빨강 바탕 |
  | `src/toss/components/Rule.tsx` | `src/components/Rule.tsx` | 검정 선 대신 화면 폭 연회색 띠 / 가는 선 |
  | `src/toss/components/PokePicker.tsx` | `src/components/PokePicker.tsx` | 아래에서 올라오는 둥근 창 + 이름 동그라미 줄 |
  | `src/toss/components/HomeProgress.tsx` | `src/components/HomeProgress.tsx` | 홈 진행 숫자를 연회색 둥근 카드 + 빨강 진행 막대로 |
  | `src/toss/lib/tabBar.ts` | `src/lib/tabBar.ts` | 하단 메뉴를 떠 있는 둥근 메뉴로(앱인토스 규칙) |
  | `src/toss/components/BonusStar.tsx` | `src/components/BonusStar.tsx` | 연말 2+1 표시: 검정 딱지 대신 연한 빨강 둥근 알약 |

  토스판에만 있는 것: `src/toss/sdk.ts`(토스 SDK를 부르는 유일한 곳), `auth.ts`(토스 로그인), `config.ts`(appName·서버 주소),
  `_check.ts`(토스판 파일이 원래 파일과 내보내는 모양이 같은지 타입 검사 — 새 토스판 파일을 만들면 한 줄 추가).
- **화면 주소 파일(`src/app/`)과 `+html`은 갈아 끼울 수 없다.** 화면 전체가 다르면 내용을 `src/components/`의 부품으로 빼고 부품을 갈아 끼운다(첫 화면처럼).
  작은 차이만 `IS_TOSS`(`src/lib/target.ts`)로 가른다. 지금 쓰는 곳: `src/app/+html.tsx`(확대 막기·라이트·홈 화면 태그), `src/app/join/[code].tsx`(웹 계정 동그라미 숨김), `src/app/login.tsx`(문구). 확인: `grep -rn IS_TOSS src --exclude-dir=toss`
- **계정 종류에 따른 차이**(웹 화면에도 토스 사람이 보이니까 떼어 내도 남는 것)는 공통 코드에 둔다: `isTossAccount`(숫자 4자리 없음, 로그아웃 없음, 설정의 "토스 계정"), `restore_candidates`의 `toss` 칸.

### 토스판 디자인: B안 "TDS 뼈대 + 했나요 포인트" (사용자 결정 2026-12-03)

- TDS(토스 디자인 시스템)는 필수가 아니라 권장. 토스가 주는 TDS 부품(`@toss/tds-mobile`)은 React 18 이하 + 웹 DOM 전용이라 우리(React 19 + react-native-web)에 못 쓴다 → **모양만 우리 부품으로 따라 그렸다.** (TDS 피그마 키트 복사는 라이선스상 금지)
- 웹판은 그대로(포스터 디자인). 토스판만: 흰 바탕, 토스 글자색(#191F28·#6B7684), 연회색 칸(#F2F4F6)·가는 선(#E5E8EB), 둥근 모서리(카드 20·버튼 16), 떠 있는 하단 메뉴.
  했나요다움으로 남긴 것: 빨강(주 버튼·찌르기·홈 제목), 큰 제목과 숫자만 Black Han Sans, 인증 스티커 카드.
- 방법: 색·크기는 토큰 파일을 통째로 갈아 끼운다(`src/toss/theme.ts`). 웹 토큰에 쓰임새 이름을 더해 뒀다 — `color.line`(구분선), `color.surface`(칸 바탕), `radius`(모서리), `home`(홈 제목·숫자 크기), `line.box`(누르는 네모 테두리). **웹판에서는 전부 예전 값과 같다**(웹 화면 픽셀 비교로 확인).
  구분선·칸 바탕은 `color.black`/`color.cream` 대신 이 이름을 쓴다(그래야 토스판이 따라 바뀐다).
- 버튼·순위 줄·찌르기 창·홈 진행 카드·하단 메뉴는 토스판 부품으로 갈아 끼운다(위 표).

### 토스판 말투와 이름 (사용자 결정 2026-12-02)

- 토스 화면 글 가이드는 "앱 안의 모든 글은 해요체"라서, **토스판은 해요체 + 서비스 이름 "했나요?"**(웹판은 반말 + "했냐?" 그대로).
- 화면 문구는 화면 코드에 직접 쓰지 않고 **`src/copy/<화면>.ts`(웹판)**에서 가져다 쓴다. 토스판은 같은 이름의 **`src/toss/copy/<화면>.ts`**로 갈아 끼운다.
  파일: `errors`(오류 코드), `common`(속도 문장), `feed`(그룹 소식 한 줄), `cards`(공유 카드·내 영상 그림 속 글자), `components`(부품·워드마크 `BRAND`·하단 메뉴),
  `checkin`, `checkin-done`, `home`, `group`, `my`, `start`(시작하기·그룹 만들기·합류·0번째 인증), `join`, `clip`, `event`, `settings`.
- **새 문구를 넣을 때는 두 파일에 다 넣는다.** 빠지면 `_check.ts` 타입 검사(`npm run typecheck`)가 오류를 낸다. 웹 전용 화면(`/restore`, `/auth/kakao`, `/debug/photo`, `MemberCircles`, `KakaoSendSheet`, 웹 첫 화면)은 토스에서 안 열려서 문구를 빼지 않았다.
- 토스판 말투 규칙: 해요체, 느낌표 없음, 사람은 "OO 님"(재촉 카드 "민지 님, 오늘 운동했나요?", 다 같이 = "다들"), 무소식 = "소식 없음", 비속어·유행어 없음.
- 토스판 링크 미리보기 그림: `public/og-toss.png`("오늘 했나요?"). `+html`의 og 문구도 토스판은 "했나요".
- 앱인토스 콘솔의 앱 이름(한국어)도 "했나요"로 바꾼다(★ 사용자). appName `haenya`(주소용 영문 ID)는 그대로.
  - 토스 위쪽 내비게이션 바의 이름·로고는 **콘솔 앱 정보**에서 온다(코드로 못 바꿈, 수정은 검토 후 반영). 로고 파일: `assets/brand/toss-logo-600.png`(600×600, 배경색 있음, 둥근 모서리·투명 없음).
- 큰 제목은 `fitHeadline()`(`src/lib/fit.ts`)으로 화면 폭에 맞춘다: 웹은 adjustsFontSizeToFit가 안 먹어서 "했나요?"가 "했…"로 잘렸다(2026-12-03). 새 큰 제목도 이걸 쓴다.

**나중에 별도 앱으로 떼어 낼 때**
1. `haenya/`를 새 폴더(예: `haenya-toss/`)로 복사.
2. `src/toss/` 안의 파일을 같은 경로(`src/…`)에 덮어쓴다(`.web` 붙은 원래 파일은 지움). `src/toss/sdk.ts`·`auth.ts`·`config.ts`는 `src/lib/toss/` 같은 곳으로.
3. `IS_TOSS`를 쓰던 곳에서 웹 쪽 분기를 지우고, `metro.config.js`의 갈아 끼우기 부분을 지운다.
4. 웹 전용(카카오, 웹 되찾기 `/restore`, `/auth/kakao`, 홈 화면 추가 태그, `functions/api/register·restore·claim·kakao-*`)을 지운다.
5. 빌드 명령을 `build`로 바꾸고 배포 설정을 새 폴더로. DB는 그대로 같이 써도 된다.

### 1차 진행 상황 (2026-12-02 시작)

**된 것 (코드, main 반영)**
- 토스용 빌드: `npm run build:ait`(`scripts/build-ait.sh`) → `dist-toss/` → `haenya.ait`(약 1MB). 웹 빌드(`build:web`, `dist/`)는 그대로.
  - 같은 코드에서 `EXPO_PUBLIC_TARGET=toss`로 빌드하고, 다른 부분은 `src/toss/`의 파일로 갈아 끼운다(위 "코드 구조"). 토스 SDK(`@apps-in-toss/web-framework` 3.12.1)는 `src/toss/sdk.ts`에서 `import()`로만 부른다.
  - 설정 `apps-in-toss.config.ts`: appName `haenya`(콘솔 이름과 같아야 함), 카메라·앨범 권한, 내비게이션 바(뒤로·홈, 라이트), 당겨서 새로고침·스와이프 뒤로 끔.
  - 토스판 HTML: 확대 막기(`user-scalable=no`), `color-scheme: light only`, 홈 화면 추가용 태그 뺌. 하단 메뉴·사진 보기는 항상 밝게(`useScheme`).
  - 토스판의 서버·그림 주소는 `https://haenya.woongstudio.com`(`siteUrl()`).
- 로그인: 화면 없이 자동. `User.createAnonymousKeyAuthCode()` → `/api/toss-login`(`functions/api/toss-login.ts`) → 토스 서버(mTLS)에서 식별키로 교환 → 가짜 이메일 `t<식별키 해시 32자>@toss.haenya.app` + 비밀번호(HMAC, 웹과 같은 `HAENYA_AUTH_SECRET`) → 화면이 로그인, 처음이면 가입(`src/toss/auth.ts`, `SessionProvider`가 `autoLogin()`을 부름).
  - 토스 계정은 숫자 4자리 없음(`needsPin`). 처음 한 번 `/login`에서 성·이름·약관만.
  - 자동 로그인이 실패하면 첫 화면에 [시작하기](다시 시도). 들어오자마자 창은 안 띄운다.
  - CORS는 `haenya.apps.tossmini.com`, `haenya.private-apps.tossmini.com`만. 인증서 바인딩(`TOSS_MTLS`)이 없으면 503 `TOSS_NOT_CONFIGURED`.
  - 점검: `bash scripts/test-toss-login.sh`(가짜 토스 서버로 성공·FAIL 봉투·봉투 없음·설정 없음·CORS 11가지).
- 초대: 토스판 초대는 `Share.createLink('intoss://haenya?join=코드')` + 공유 창(`copyOrShareInvite`). 경로 대신 쿼리 → 첫 화면(`/?join=코드`)이 `/join/코드`로 보낸다. 토스판 초대 화면은 웹 계정 동그라미·빈 자리 묻기 없이 바로 새 멤버로.
- 웹 그룹에 토스 사람이 섞여도 된다: 웹 초대·되찾기 화면은 그 사람을 "이름 · 토스" 동그라미로 보여 주고 "토스 앱에서 열면 바로 들어간다."(DB `restore_candidates*`에 `toss` 칸).

**남은 것**
- ★ 앱인토스 콘솔: 미니앱 등록(appName `haenya`로. 다르면 세 곳 같이 고침) → **mTLS 인증서 발급**(개발 › mTLS 인증서, zip 안에 `.crt`·`.key`).
- (끝, 12-02) 인증서를 Cloudflare에 올림(사용자) → `wrangler.jsonc`에 `TOSS_MTLS` 바인딩(ID 3d3333a2-…). **실서버 확인:** 가짜 코드로 `/api/toss-login` → 401 `TOSS_AUTH_FAILED`(토스 서버가 봉투로 거절 = 인증서 통과). 인증서가 안 통하면 502 `TOSS_UNREACHABLE`. 인증서 만료일은 콘솔 목록에서 보고 만료 전에 새로 받아 바꾼다. 참고용 예전 안내: 인증서를 Worker에 올리기 `npx wrangler mtls-certificate upload --cert … --key … --name haenya-toss` → 나온 ID를 `wrangler.jsonc`의 `"mtls_certificates": [{ "binding": "TOSS_MTLS", "certificate_id": "…" }]`에 넣고 배포. 키 파일은 저장소에 올리지 않는다.
- 공유: 토스판은 카카오 SDK 대신 휴대폰 공유 창 + 토스 링크로 바꿨다(`src/toss/lib/kakao.ts`, `share.ts`). 토스 웹뷰에서 그림 파일 공유(navigator.share files)가 되는지 실기기 확인 필요(안 되면 문장+링크만 감). 공유 창에서 실제로 보냈는지는 알 수 없어 찌르기는 보낸 것으로 친다.
- 사진: 토스 웹뷰에서 `<input type=file>` 카메라·앨범이 되는지, 앨범 EXIF 날짜가 오는지 테스트앱에서 확인.
- (끝) 설정: 토스 계정은 로그아웃·숫자 바꾸기 숨김, 그룹장 멤버 목록에 "토스 계정".
- (끝, 12-02) 토스판 문구 전부 해요체 + "했나요?", 토스판 약관·개인정보처리방침(토스 식별값·비바리퍼블리카 위탁).
- 번들 올리기: `npm run build:ait` → `AIT_API_KEY=proxy-injected npm run deploy:ait -- -m "메모"`. 콘솔 배포 키는 Claude 작업 환경에 저장돼 프록시가 붙인다(apps-in-toss.toss.im). Node 기본 fetch가 프록시를 쓰게 `NODE_USE_ENV_PROXY=1`(스크립트에 들어 있음). 사용자 컴퓨터에서는 `npx ait token add`로 키를 넣고 `npm run deploy:ait`.
  - (12-02) 첫 테스트 번들 올림: deploymentId 01a2378b-0796-7ddb-a250-4218450140fe. 남은 것: 콘솔 QR로 실기기 테스트 → 검수.
  - (12-03) 두 번째 테스트 번들: 했나요정(요정 인증·꾸미기·처음 만들기), 인원 제한 풀기, 인증샷 남기기(사이트 안 카메라·직전 사진 겹치기) 포함. deploymentId 01a23b4b-140a-7050-a403-03b547073d9c. 카메라는 `apps-in-toss.config.ts`의 camera 권한 + `allowsInlineMediaPlayback`으로 열릴 것으로 보지만 → 사용자가 토스 앱에서 열리는 것 확인(웹 카메라 getUserMedia, 토스 `openCamera`는 안 씀).
  - (12-03) 세 번째 테스트 번들: 카메라 확대(두 손가락·1x 버튼). deploymentId 01a23bdb-aa7e-7c10-b031-404f0e8ad845.
  - (12-04) 네 번째 테스트 번들: 목표 고정·첫 주 순위·첫 인증 안내·첫 주 할 일. deploymentId 01a23f4e-7740-798a-8209-5e63a8d32ff2.
  - (12-04) 다섯 번째: 순위 3개(우리 그룹·리그·전체) + 내 기록으로 찌르기. deploymentId 01a23f57-67e1-7f5d-9b71-76a56a7e09ef.
  - (12-04) 여섯 번째: 영상 바로 굽기 시험 화면(사용자가 토스 앱에서 확인 OK). deploymentId 01a23f6c-4010-7446-920e-cef5ba03cbc5.
  - (12-04) 일곱~아홉 번째: 내 영상 바로 굽기·주간 영상(01a23f7f), 홈 리그 줄 C안(01a240d9), 홈 순위 3줄·소식 2줄(01a240e9).
  - (12-04) 출시 점검 반영: 자체 뒤로 버튼 숨김·탭 뒤로 순서·이름 금지어·그룹 옮기기·0번째 인증 버튼 (아래 번들 메모 "출시 점검 1차").
  - (12-04) 출시 점검 2차: 소개 3장·그룹 자동 생성·"이번 주 2/3" 스티커(01a2414d, 01a24168). 3일 초대장 + 운동 사진은 다음 번들.
  - 주의: 출시 승인 전에는 `intoss://` 공유 링크가 안 열릴 수 있다(개발자 커뮤니티 사례). 테스트는 콘솔 QR(`intoss-private://`)로.

### 오픈 전에 지울 테스트 데이터 (사용자 결정 2026-12-03)

테스트는 실제 멤버(건강모임_2026)와 섞이지 않게 **테스터 계정 + 테스트 그룹**에서만 한다. 출시 직전에 아래를 전부 지운다(지우기 전 사용자에게 확인. 사진 파일 먼저 → `delete_user_account`).

| 무엇 | 값 | 비고 |
|---|---|---|
| 웹 테스터 계정 | 이름 "테스터"(성 '테'), user_id `29c42603-56c6-4a1f-a40a-d511d5a41ef9` | 숫자 4자리는 대화로만 전달(저장소에 안 적음) |
| 테스트 그룹 | "테스트", 초대 코드 `5K7EGERU`, group_id `fae816d7-b87c-46b5-a453-6fdcfbdca660` | 주 3회·올해 150. 마지막 멤버가 지워지면 그룹도 같이 지워진다 |
| 토스 테스터 계정 | 사용자 본인 토스 계정으로 테스트앱(QR)을 열면 자동 생성. 이름을 "테스터"로 | 출시 후 같은 토스 계정으로 다시 들어오면 새로 가입된다 |

- 토스 테스트앱 안에서는 초대 링크(`intoss://`)가 출시 전엔 안 열릴 수 있어, 토스 테스터를 테스트 그룹에 넣을 때는 Claude가 SQL로 넣거나 토스 안에서 새 그룹을 만든다.
- 테스트 그룹 이름은 웹 `/restore` 그룹 목록에 보인다(누구나 볼 수 있는 목록).

### 1차 — 토스판 출시 (1월 중순 목표)
1. 토스용 빌드: 지금 코드에 앱인토스 웹 SDK를 붙이고 `npm run build:ait`(가칭) 하나 더. 웹 빌드는 그대로.
2. 로그인: `getAnonymousKey()` + 인증 코드 교환 → 우리 서버(Worker `/api/toss-login`, mTLS 인증서) → Supabase 계정 발급·로그인. DB `profiles`에 토스 식별키 칸(유일). 처음 들어오면 성·이름·약관만(숫자 4자리 없음).
3. 초대: 토스판에서는 초대 링크를 `getTossShareLink('intoss://haenya/join/코드', og)`로. 웹에서 만든 그룹에 토스 사람도 들어올 수 있게(같은 초대 코드).
4. 화면: 토스 내비게이션 바(뒤로·닫기, 처음 화면에서 뒤로 = 종료), 라이트 모드 고정, 확대 끄기, 시작 직후 창 없음.
5. 공유: 카톡 JS SDK 대신 토스 공유/OS 공유 시트로 카드 이미지 + 토스 링크. 찌르기는 지금처럼 "보냈을 때만 기록".
6. 사진: 카메라 인증 확인, 앨범 날짜 처리, 업로드(긴 변 1600 + 작은 사진 480) 그대로 되는지.
7. 약관·개인정보처리방침에 토스 식별키·토스 제공 정보 추가.
8. 출시 점검: 플러그인 `launch` 기술 + 비게임 출시 체크리스트 → 샌드박스·QR 실기기 테스트 → 검수 요청.

### 2차 — 푸시 찌르기
1. 콘솔에 기능성 메시지 템플릿 등록(예: 제목 "찌르기 도착", 본문 "{이름}님이 오늘 했는지 물어봤어요.") + 알림 동의문 → 검수 통과 여부 확인.
2. 통과하면 `send_nudge` 성공 시 서버가 받는 사람의 식별키로 발송(웹 사용자에게는 안 감).

### 나중에
- 그룹 여러 개 들기(지금 DB가 한 사람 = 한 그룹: `group_members_one_group_per_user`).
- 오픈 그룹(혼자 온 사람 → 시즌제 자동 배정). 푸시가 있어야 의미 있음.
- 그룹 잔디(디자인 더 필요), 벌칙 장부.
