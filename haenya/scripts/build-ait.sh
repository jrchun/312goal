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
npx expo export --platform web --output-dir dist-toss
node scripts/fix-web-assets.mjs dist-toss
node scripts/strip-eval.mjs dist-toss
npx ait build
ls -la haenya.ait
