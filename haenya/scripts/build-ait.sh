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
# --clear: 캐시가 남으면 app.json 버전 등 바뀐 설정이 안 들어간다(2026-12-07 1.1.0이 1.0.0으로 들어간 일)
npx expo export --platform web --output-dir dist-toss --clear
node scripts/fix-web-assets.mjs dist-toss
node scripts/strip-eval.mjs dist-toss
npx ait build
ls -la haenya.ait
