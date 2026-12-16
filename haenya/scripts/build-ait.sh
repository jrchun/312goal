#!/usr/bin/env bash
# 토스 미니앱 번들 만들기: npm run build:ait → haenya.ait (앱인토스 콘솔에 올리는 파일)
# 웹판(dist/)과 따로 dist-toss/ 에 빌드한다. 아래 값은 모두 공개 값(wrangler.jsonc·화면 코드에도 들어감).
set -euo pipefail
cd "$(dirname "$0")/.."
export EXPO_PUBLIC_TARGET=toss
export EXPO_PUBLIC_SUPABASE_URL="${EXPO_PUBLIC_SUPABASE_URL:-https://hfnwadutbowgxrosnypz.supabase.co}"
export EXPO_PUBLIC_SUPABASE_ANON_KEY="${EXPO_PUBLIC_SUPABASE_ANON_KEY:-sb_publishable_Sobhyh8d3S0u9WXLoilazw_K2_EmF2u}"
export EXPO_PUBLIC_SITE_URL="${EXPO_PUBLIC_SITE_URL:-https://haenya.woongstudio.com}"
export NODE_ENV=production
rm -rf dist-toss
# 캐시가 남으면 app.json 버전 등 바뀐 설정이 안 들어간다(2026-12-07 1.1.0이 1.0.0으로 들어간 일).
# 그래서 설정 파일·패키지·공개 값이 지난번과 다를 때만 처음부터 묶는다(--clear, 24초). 같으면 이어서 묶는다(약 5초, 2026-12-16).
# 강제로 처음부터: CLEAR=1 npm run build:ait
STAMP_DIR=node_modules/.cache
STAMP="$STAMP_DIR/haenya-ait-stamp"
NOW_STAMP=$({ cat app.json apps-in-toss.config.ts metro.config.js package-lock.json; env | grep '^EXPO_PUBLIC_' | sort; } | sha256sum | cut -c1-16)
CLEAR_FLAG=""
if [ "${CLEAR:-}" = "1" ] || [ "$(cat "$STAMP" 2>/dev/null)" != "$NOW_STAMP" ]; then CLEAR_FLAG="--clear"; echo "build-ait: 설정이 바뀌어 처음부터 묶는다"; fi
rm -f "$STAMP"
npx expo export --platform web --output-dir dist-toss $CLEAR_FLAG
mkdir -p "$STAMP_DIR" && echo "$NOW_STAMP" > "$STAMP"
node scripts/fix-web-assets.mjs dist-toss
node scripts/strip-eval.mjs dist-toss
npx ait build
ls -la haenya.ait
