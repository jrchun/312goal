#!/usr/bin/env bash
# /api/toss-login 로컬 점검 (인증서 없이). 가짜 mTLS로 토스 서버 응답 봉투별 처리를 확인한다.
set -euo pipefail
cd "$(dirname "$0")/.."
npx -y esbuild@0.25.0 worker/index.ts --bundle --format=esm --platform=neutral --outfile=scripts/test/.worker.bundle.mjs --log-level=warning
trap 'rm -f scripts/test/.worker.bundle.mjs' EXIT
node scripts/test/toss-login.test.mjs
