# 312goal 저장소

## 답변 언어 (가장 중요)

- 사용자에게 하는 답변은 **반드시 한국어**로 쓴다. 영어로 답하지 않는다.
- 전문 용어는 쉬운 말로 풀어서 설명하고, 필요하면 예시를 든다. 사용자는 개발 지식이 많지 않다.

## main 반영 규칙 (사용자 결정 2026-11-11)

main에 들어가면 바로 실제 사이트에 배포된다. 멤버들이 쓰는 중이다.

- **묻지 않고 바로 반영**: 버그 수정, 사용자가 요청한 그대로의 변경, 문서 수정. 작업 브랜치에 올림 → 검사(타입 검사, DB를 바꿨으면 `docs/db-test/run.sh`) → PR 만들어 main에 합침 → 배포 성공과 실제 사이트 확인 → 결과 보고.
- **먼저 묻고 반영**: 여러 시안 중 고르는 일(화면 디자인 등, 사용자가 고른 뒤에는 바로 반영), 사용자가 요청하지 않은 눈에 띄는 변경.
- **항상 먼저 묻기**: 실제 DB의 데이터 삭제·표 삭제(테스트 계정은 예외: `haenya/scripts/cleanup-test-accounts.sh`가 찾은 계정은 묻지 않고 지운다 — 사용자 결정 2026-12-09), 비밀값·로그인 설정 변경.
- 합친 뒤에는 작업 브랜치를 최신 main에서 다시 시작한다.

## 구성: 별개인 두 프로젝트 (섞지 말 것)

- `312goal/`: 기존 2026 "150 Challenge" 사이트(`index.html`, `admin.html`, `image/`, `_headers`). 옛 Supabase 프로젝트. Cloudflare Pages 프로젝트 `312goal`이 **이 폴더만** 배포(기준 폴더 `312goal`, 빌드 없음, 감시 경로 `312goal/*`).
- `haenya/`: 새 서비스 "했냐"(Expo 웹앱). 새 Supabase 프로젝트. Cloudflare **Workers** `haenya`(https://haenya.woongstudio.com)가 **이 폴더만** 배포(기준 폴더 `haenya`, 감시 경로 `haenya/*`). 옛 Pages 프로젝트 `haenya`(haenya.pages.dev)는 옛 주소 넘겨주기용. 작업 규칙은 `haenya/CLAUDE.md`.
- 두 프로젝트는 코드·DB·배포·비밀값을 공유하지 않는다. 한쪽 작업이 다른 쪽 파일·설정을 건드리지 않게 한다.
- 둘 다 `main` 브랜치에서 배포된다.
- 저장소 맨 위에는 공통 문서(README.md, CLAUDE.md)와 GitHub 설정(`.github/`)만 둔다.

@haenya/CLAUDE.md
