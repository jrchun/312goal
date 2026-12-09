#!/usr/bin/env bash
# 테스트하면서 생긴 계정을 찾아서 지운다 (사진 파일 먼저 → DB delete_user_account).
# 사용: bash scripts/cleanup-test-accounts.sh            → 지울 후보만 보여 준다 (아무것도 안 지움)
#       bash scripts/cleanup-test-accounts.sh --delete   → 후보를 전부 지운다
#       bash scripts/cleanup-test-accounts.sh --delete <uuid> ...  → 적은 계정만 지운다
# 후보: ① 성 '테'·이름이 '테'로 시작(테스트 계정 규칙)
#       ② 토스 계정인데 이름이 기본값 '친구'(이름·약관 전에 멈춤)이고 그룹·인증이 없음
#          → 토스 테스트 QR로 열어 보고 그만둔 계정. ★ 토스판이 실제로 열린 뒤엔 진짜 사람일 수 있으니 묻고 지운다.
# 인증: Claude 작업 환경에서는 프록시가 토큰을 붙인다. 내 컴퓨터면 SUPABASE_ACCESS_TOKEN.
set -euo pipefail
cd "$(dirname "$0")/.."
REF=hfnwadutbowgxrosnypz
TOKEN="${SUPABASE_ACCESS_TOKEN:-proxy-injected}"

sql() { bash scripts/db-apply.sh "$1"; }

DELETE=0
if [ "${1:-}" = "--delete" ]; then DELETE=1; shift; fi

CANDIDATES="
select p.id, p.nickname, split_part(u.email,'@',2) as kind,
       to_char(u.created_at at time zone 'Asia/Seoul','YYYY-MM-DD HH24:MI') as created,
       (select g.name from group_members m join groups g on g.id = m.group_id where m.user_id = p.id) as grp,
       (select count(*) from checkins c where c.user_id = p.id) as checkins
from profiles p join auth.users u on u.id = p.id
where p.family_name = '테' or p.nickname like '테%'
   or (p.nickname = '친구' and u.email like '%@toss.haenya.app'
       and not exists (select 1 from group_members m where m.user_id = p.id)
       and not exists (select 1 from checkins c where c.user_id = p.id))
order by u.created_at"

ROWS="$(sql "$CANDIDATES")"
echo "$ROWS" | python3 -c '
import json,sys
rows=json.load(sys.stdin)
if not rows: print("지울 테스트 계정 없음."); sys.exit()
for r in rows: print("%s  %-8s %-18s %s  그룹=%s  인증=%s" % (r["id"], r["nickname"], r["kind"], r["created"], r["grp"], r["checkins"]))'

[ "$DELETE" = 1 ] || { echo; echo "(보기만 함. 지우려면 --delete)"; exit 0; }

if [ $# -gt 0 ]; then IDS="$*"; else IDS="$(echo "$ROWS" | python3 -c 'import json,sys; print(" ".join(r["id"] for r in json.load(sys.stdin)))')"; fi
[ -n "$IDS" ] || exit 0

KEY="$(curl -sS --fail-with-body -m 30 "https://api.supabase.com/v1/projects/$REF/api-keys?reveal=true" -H "Authorization: Bearer $TOKEN" |
  python3 -c 'import json,sys; print(next(k["api_key"] for k in json.load(sys.stdin) if k["name"]=="service_role"))')"

for id in $IDS; do
  [[ "$id" =~ ^[0-9a-f-]{36}$ ]] || { echo "잘못된 id: $id"; exit 1; }
  # 1) 사진 파일 먼저 (SQL로는 storage 파일을 못 지운다)
  FILES="$(sql "select bucket_id, name from storage.objects where owner::text = '$id' or name like '$id/%'")"
  echo "$FILES" | python3 -c '
import json,sys,collections
by=collections.defaultdict(list)
for f in json.load(sys.stdin): by[f["bucket_id"]].append(f["name"])
for b,names in by.items(): print(b, json.dumps({"prefixes": names}))' |
  while read -r bucket body; do
    curl -sS --fail-with-body -m 60 -X DELETE "https://$REF.supabase.co/storage/v1/object/$bucket" \
      -H "Authorization: Bearer $KEY" -H "apikey: $KEY" -H "Content-Type: application/json" --data "$body" >/dev/null
    echo "  사진 파일 지움: $bucket"
  done
  # 2) DB 계정 (그룹에 혼자면 그룹째 지워짐)
  sql "select public.delete_user_account('$id')" >/dev/null
  echo "지움: $id"
done
