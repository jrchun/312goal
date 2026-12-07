# 토스 콘솔 MCP 연결 (집에서 할 일, 2026-12-07 정리)

목표: Claude가 토스판 **검수 신청까지** 하게 만들기.

## 지금 상황

| 통로 | 상태 | 할 수 있는 것 |
|---|---|---|
| 배포용 열쇠(API 키, 클라우드 작업 환경에 저장됨) | 연결됨 | 번들 올리기, 올린 버전 상태 보기. **검수 신청은 못 함**(토스가 이 열쇠로는 열어 두지 않음) |
| 토스 콘솔 MCP (`mcp.toss.im`) | **연결 안 됨** | 검수 신청(`bundle_submit_review`·`review_submit`), 검수 가능 여부(`miniapp_release_status`), 반려 사유, 테스트 푸시, 통계, 푸시 템플릿 등 콘솔 기능 대부분 |

- claude.ai 커넥터로 콘솔 MCP를 추가해 봤지만, 클라이언트 ID `mcp-gateway`까지 넣어도 토스 로그인 화면(business-accounts.toss.im)에서 **400 Bad Request**가 났다. 휴대폰 Safari·Claude 앱 둘 다.
- 토스 공식 안내는 **Claude Code와 Codex만** 적어 두었다 → 내 컴퓨터의 Claude Code로 연결해 본다.
- 안내 문서: https://developers-apps-in-toss.toss.im/guide/console-mcp

## 집에서 할 일 (순서대로)

**1. 터미널에 붙여 넣기**

```
claude mcp add apps-in-toss-console --transport http --scope user --client-id mcp-gateway https://mcp.toss.im/adapters/apps-in-toss-console/mcp
```

- 오류가 나면 `--scope user`만 빼고 다시 넣는다(토스 안내 원본 명령).

**2. 로그인**

1. 터미널에 `claude` 입력해 Claude Code 켜기
2. Claude Code 안에서 `/mcp` → `apps-in-toss-console` 고르기 → 인증(Authenticate)
3. 브라우저에 뜬 토스 로그인 창에서 **앱인토스 콘솔 계정**으로 로그인

**3. 확인**

Claude Code에 그대로 입력:

```
콘솔 MCP가 잘 연결됐는지 확인해줘. haenya 미니앱의 검수 상태와 검수 요청 가능 여부도 알려줘.
```

**4. 정리**

- claude.ai 설정 → 커넥터의 "Toss MCP"(400 나는 것)는 지운다: https://claude.ai/settings/connectors

## 결과별 다음 단계

- **컴퓨터에서 연결 성공**: 검수 신청은 그 컴퓨터의 Claude Code에서 한다(클라우드 세션에서는 여전히 못 씀). 순서: 클라우드 세션에서 수정·번들 올리기 → 컴퓨터 Claude Code에서 "검수 요청 가능한지 확인하고 최신 번들 검수 신청해줘".
- **컴퓨터에서도 400**: 토스 쪽 문제. 앱인토스 개발자 문의에 이렇게 보낸다:
  "콘솔 MCP(https://mcp.toss.im/adapters/apps-in-toss-console/mcp, client-id mcp-gateway) 연결 시 business-accounts.toss.im 로그인 화면에서 400 Bad Request가 납니다. claude.ai 커스텀 커넥터와 Claude Code 둘 다 같습니다."
- 그 전까지는 지금처럼: Claude가 번들 올리기까지, 검수 신청 버튼은 콘솔(https://apps-in-toss.toss.im/console)에서 직접.

## 참고

- 마지막으로 확인한 올린 번들: 버전 `20261203-1`, 검수 상태 `CREATED`(검수 신청 안 함), 테스트 완료.
- 검수 신청 전 조건: 그 번들로 테스트 1회 이상. 한 번에 한 버전만 검수 가능.
- 롤백·푸시 발송처럼 되돌리기 어려운 동작은 Claude가 실행 전에 꼭 물어보게 한다.
