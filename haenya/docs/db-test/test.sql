\set QUIET on
\pset footer off
-- 사용자 a..n (14명)
do $$ declare c char; begin
  foreach c in array string_to_array('a,b,c,d,e,f,g,h,i,j,k,l,m,n', ',') loop
    -- 프로필은 트리거(handle_new_user)가 카카오 닉네임으로 만든다
    insert into auth.users (id, raw_user_meta_data) values (md5(c)::uuid, jsonb_build_object('name', upper(c)));
  end loop; end $$;
insert into auth.users (id) values (md5('noname')::uuid);
\echo '== 0. 첫 로그인 프로필 자동 생성'
select count(*) as "프로필 수(15)", (select nickname from profiles where id = md5('noname')::uuid) as "닉네임 없는 사람(친구)",
       (select count(*) from profiles where terms_agreed_at is null) as "약관 미동의(15)" from profiles;
create function pg_temp.as_user(c text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', md5(c), false) $$;
create function pg_temp.uid(c text) returns uuid language sql as $$
  select md5(c)::uuid $$;
create function pg_temp.try(q text) returns text language plpgsql as $$
  begin execute q; return 'ok'; exception when others then return 'ERR ' || sqlerrm; end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
-- 시험 편의: 시험에서 만드는 그룹마다 그룹 코드와 같은 값의 초대장을 하나 둔다(예전 시험들이 코드로 합류하므로).
-- 진짜 초대장 규칙은 30번에서 따로 본다.
create function public.test_invite_shim() returns trigger language plpgsql as $$
begin insert into public.invites (token, group_id) values (new.invite_code, new.id); return new; end $$;
create trigger test_invite_shim after insert on public.groups for each row execute function public.test_invite_shim();

\echo '== 1. 날짜 판정 (새벽 3시 기준)'
select to_check_date('2027-01-13 23:50+09') as "23:50→13", to_check_date('2027-01-14 00:10+09') as "00:10→13",
       to_check_date('2027-01-14 02:59+09') as "02:59→13", to_check_date('2027-01-14 03:00+09') as "03:00→14",
       week_start('2027-01-17') as "일→월12", week_start('2027-01-18') as "월→18";

set role authenticated;
select pg_temp.as_user('a');
select invite_code as code from create_group('운동 4인방') \gset
\echo '== 2. 그룹 만들기, 같은 사람이 또 만들기'
select pg_temp.try($$select create_group('또')$$) as "두번째 그룹 (ALREADY_IN_GROUP 기대)";

\echo '== 3. 합류 b..l → 12명, 13번째 n도 들어온다(인원 제한 없음, 2026-12-03)'
select string_agg(r, ' ') from (select pg_temp.as_user(c), pg_temp.try(format('select join_group(%L)', lower(:'code'))) r
  from unnest(string_to_array('b,c,d,e,f,g,h,i,j,k,l', ',')) c) x;
select pg_temp.as_user('n');
select pg_temp.try(format('select join_group(%L)', :'code')) as "13번째 n (ok 기대)";
select pg_temp.try($$select leave_group(group_id) from group_members where user_id = pg_temp.uid('n')$$) as "n 나가기 (뒤 시험은 12명 기준)";
select pg_temp.as_user('b');
select pg_temp.try(format('select join_group(%L)', :'code')) as "b 다시 링크 (ok 기대)";
select pg_temp.try($$select join_group('NOPE1234')$$) as "잘못된 코드";

select id as gid from groups \gset
\echo '== 4. 인증 제출'
select pg_temp.as_user('a');
select counted, date_verified, week_count, weekly_goal, season_count, season_goal
  from submit_checkin(:'gid', :'gid' || '/' || pg_temp.uid('a') || '/1.jpg', now());
select counted as "같은날 두번째 counted(false 기대)", week_count from submit_checkin(:'gid', :'gid' || '/' || pg_temp.uid('a') || '/2.jpg', now());
select pg_temp.try(format('select submit_checkin(%L, %L, now() - interval ''1 day'')', :'gid', :'gid' || '/' || pg_temp.uid('a') || '/3.jpg')) as "어제 사진";
select pg_temp.try(format('select submit_checkin(%L, %L, now())', :'gid', :'gid' || '/' || pg_temp.uid('b') || '/x.jpg')) as "남의 폴더 경로";
select pg_temp.as_user('b');
select counted, date_verified as "촬영시각 없음→verified false" from submit_checkin(:'gid', :'gid' || '/' || pg_temp.uid('b') || '/1.jpg', null);

\echo '== 5. 찌르기'
select pg_temp.as_user('a');
select * from send_nudge(:'gid', pg_temp.uid('c'));
select pg_temp.try(format('select send_nudge(%L, %L)', :'gid', pg_temp.uid('c'))) as "같은 날 또";
select pg_temp.try(format('select send_nudge(%L, %L)', :'gid', pg_temp.uid('a'))) as "자기 자신";
select pg_temp.try(format('select send_nudge(%L, %L)', :'gid', pg_temp.uid('m'))) as "그룹 밖 사람";
select * from send_nudge(:'gid', pg_temp.uid('b')) as "다른 사람은 찌를 수 있음";
select my_nudges_today(:'gid') as "오늘 찌른 사람";
select * from send_group_nudge(:'gid') as "다 같이 찌르기(오늘 안 한 사람만)";
select pg_temp.try(format('select send_group_nudge(%L)', :'gid')) as "다 같이 또";
select my_nudges_today(:'gid') ->> 'all' as "다 같이 했음(true 기대)";
select nudges_sent as "찌른 횟수(개인 2 + 얘들아 1 = 3)" from my_stats(:'gid');
select pg_temp.try(format('delete from group_members where group_id = %L and user_id = auth.uid()', :'gid')) as "멤버 표 직접 삭제(ERR)";
\echo '== 5-1. 찌르기 알림'
select count(*) as "받는 사람 알림 꺼짐 → 0행" from nudge_push_claim(pg_temp.uid('c'));
select pg_temp.as_user('c');
select pg_temp.try($$select set_toss_push_key('enc-0123456789abcdefghij')$$) as "알림 켜기(ok)";
select toss_push_on() as "켜짐(t)";
select pg_temp.try('select * from toss_push') as "암호문 표 직접 읽기(ERR)";
select jsonb_array_length(v -> 'pokers') as "나를 찌른 사람(1)", v -> 'pokers' -> 0 ->> 'name' as "찌른 사람 이름",
       (v ->> 'from')::uuid = pg_temp.uid('a') as "고른 사람 = a(t)", jsonb_array_length(v -> 'photos') as "a 사진(2)",
       jsonb_array_length(v -> 'board') as "비교 2명(2)", (v -> 'board' -> 1 ->> 'is_me')::boolean as "마지막이 나(t)"
  from (select poke_view() v) x;
select (poke_view(pg_temp.uid('d')) ->> 'from')::uuid = pg_temp.uid('a') as "안 찌른 사람 고르면 무시(t)";
select pg_temp.as_user('a');
select key_enc, from_user = pg_temp.uid('a') as "보낸 사람(t)" from nudge_push_claim(pg_temp.uid('c'));
select count(*) as "같은 찌르기 두 번째 알림 → 0행" from nudge_push_claim(pg_temp.uid('c'));
select count(*) as "안 찌른 사람 → 0행" from nudge_push_claim(pg_temp.uid('d'));
select jsonb_array_length(poke_view() -> 'pokers') as "a를 찌른 사람(0)";
select pg_temp.as_user('c');
select pg_temp.try('select set_toss_push_key(null)') as "알림 끄기(ok)";
select toss_push_on() as "꺼짐(f)";
select pg_temp.as_user('a');
select pg_temp.as_user('c');
select pg_temp.try(format('select send_nudge(%L, %L)', :'gid', pg_temp.uid('d'))) as "오늘 인증 안 한 사람 찌르기(CHECKIN_FIRST)";
select pg_temp.try(format('select send_group_nudge(%L)', :'gid')) as "인증 안 하고 다 같이(CHECKIN_FIRST)";
select pg_temp.as_user('a');

\echo '== 6. 권한 (RLS)'
reset role;
insert into storage.objects (bucket_id, name) values ('checkins', :'gid' || '/' || pg_temp.uid('a') || '/1.jpg');
set role authenticated;
select pg_temp.as_user('m');  -- 그룹 밖
select (select count(*) from checkins) as "m: 인증 보임(0)", (select count(*) from profiles) as "m: 프로필(본인1)",
       (select count(*) from storage.objects) as "m: 사진(0)", (select count(*) from groups) as "m: 그룹(0)";
select pg_temp.try(format('insert into checkins (group_id,user_id,check_date,photo_path,date_verified,counted) values (%L,%L,current_date,''x'',true,true)', :'gid', pg_temp.uid('m'))) as "직접 insert";
select pg_temp.try(format('insert into storage.objects (bucket_id,name) values (''checkins'', %L)', :'gid' || '/' || pg_temp.uid('m') || '/h.jpg')) as "m 사진 업로드";
select pg_temp.as_user('b');
select (select count(*) from checkins) as "b: 인증(3)", (select count(*) from storage.objects) as "b: 사진(1)";
select pg_temp.try($$update group_members set role = 'owner'$$) as "b가 role 변경";
select pg_temp.try($$update groups set name = '해킹'$$) as "b가 그룹명 변경(0행)", (select name from groups);
select pg_temp.try(format('update group_members set season_goal = 100 where user_id = %L', pg_temp.uid('b'))) as "b 연간목표 수정",
       (select season_goal from group_members where user_id = pg_temp.uid('b'));
select pg_temp.try(format('insert into storage.objects (bucket_id,name) values (''checkins'', %L)', :'gid' || '/' || pg_temp.uid('a') || '/fake.jpg')) as "b가 a 폴더에 업로드";

\echo '== 7. 집계 (c: 최근 5주 매주 3회 / d: 지난주만 3회 / 이번 주 미달성)'
reset role;
insert into checkins (group_id,user_id,check_date,photo_path,date_verified,counted)
select :'gid', pg_temp.uid('c'), week_start(haenya_today()) - 7*w + dd, 'p', true, true
  from generate_series(1,5) w, generate_series(0,2) dd;
insert into checkins (group_id,user_id,check_date,photo_path,date_verified,counted)
select :'gid', pg_temp.uid('d'), week_start(haenya_today()) - 7 + dd, 'p', true, true from generate_series(0,2) dd;
update group_members set joined_at = now() - interval '60 days';
set role authenticated;
select pg_temp.as_user('a');
select nickname, is_me, week_count, season_count, days_silent, streak_weeks, rank_weeks, rank, rank_by
  from group_week_board(:'gid') where nickname in ('A','B','C','D','E');
\echo '-- 그룹이 생긴 지 4주가 넘으면 지난 4주 순위로'
reset role; update groups set created_at = now() - interval '60 days' where id = :'gid'; set role authenticated;
select nickname, week_count, rank_weeks, rank, rank_by
  from group_week_board(:'gid') where nickname in ('A','B','C','D','E') order by rank, nickname;
select * from my_stats(:'gid');
select count(*) as "my_weeks 행", sum(case when is_current then 1 else 0 end) as "이번 주" from my_weeks(:'gid');
select * from group_week_summary(:'gid');
\echo '-- 이번 주에 들어온 멤버는 지난주 결산에 안 센다 (새 그룹 "지난주 0/3" 줄 숨김, 2026-12-15)'
reset role; update group_members set joined_at = now() where group_id = :'gid'; set role authenticated; select pg_temp.as_user('a');
select member_count as "새 그룹 지난주 멤버(0 기대)", group_target as "목표(0 기대)" from group_week_summary(:'gid');
reset role; update group_members set joined_at = now() - interval '60 days' where group_id = :'gid'; set role authenticated; select pg_temp.as_user('a');
select member_count > 0 as "예전 멤버는 그대로(t 기대)" from group_week_summary(:'gid');
reset role; set role anon; select set_config('request.jwt.claim.sub', '', false);
\echo '== 8. 초대 미리보기 (비로그인)'
select * from get_invite_preview(:'code');
select pg_temp.try(format('select join_group(%L)', :'code')) as "anon 합류 시도";

\echo '== 9. 랭킹 B안 (최근 4주 중 채운 주 수) — 호·고은·민지·성우 예시'
reset role;
delete from checkins where user_id in (pg_temp.uid('c'), pg_temp.uid('d'), pg_temp.uid('e'), pg_temp.uid('f'));
update profiles set nickname = case id when pg_temp.uid('c') then '호' when pg_temp.uid('d') then '고은'
  when pg_temp.uid('e') then '민지' when pg_temp.uid('f') then '성우' else nickname end;
-- 주별 횟수: 4주 전, 3주 전, 2주 전, 지난주, 이번 주
insert into checkins (group_id,user_id,check_date,photo_path,date_verified,counted)
select :'gid', pg_temp.uid(u), week_start(haenya_today()) - 7 * (4 - wi) + dd, 'p', true, true
from (values ('c', array[3,4,3,3,3]), ('d', array[1,3,3,3,1]), ('e', array[0,0,3,3,0]), ('f', array[3,3,3,2,2])) v(u, cnts),
     generate_series(0, 4) wi, generate_series(0, 6) dd
where dd < cnts[wi + 1];
set role authenticated;
select pg_temp.as_user('a');
select rank as "순위", nickname as "이름", rank_weeks as "최근4주 채운 주(기대: 호4 성우3 고은3 민지2)",
       season_count as "시즌 누적", week_count as "이번 주"
from group_week_board(:'gid') where nickname in ('호','고은','민지','성우');

\echo '== 10. 인증 삭제 → 같은 날 다음 사진이 인정으로'
reset role;
select id as gid2 from groups limit 1 \gset
insert into checkins (group_id,user_id,check_date,photo_path,date_verified,counted,created_at) values
  (:'gid', pg_temp.uid('e'), haenya_today(), 'p1', true, true,  now() - interval '2 minutes'),
  (:'gid', pg_temp.uid('e'), haenya_today(), 'p2', true, false, now() - interval '1 minutes');
set role authenticated; select pg_temp.as_user('e');
delete from checkins where photo_path = 'p1';
reset role;
select photo_path, counted as "p2 인정(t 기대)" from checkins where user_id = pg_temp.uid('e') and check_date = haenya_today();

\echo '== 11. 내부 함수는 일반 사용자가 못 부른다'
set role authenticated; select pg_temp.as_user('m');
select pg_temp.try(format('select delete_user_account(%L)', pg_temp.uid('a'))) as "남의 계정 삭제 시도",
       pg_temp.try(format('select release_membership(%L, %L)', pg_temp.uid('a'), :'gid')) as "남을 그룹에서 빼기 시도";

\echo '== 12. 그룹장 나가기 → 다음 멤버가 그룹장'
select pg_temp.as_user('a');
select pg_temp.try(format('select leave_group(%L)', :'gid')) as "a 나가기";
reset role;
select p.nickname as "새 그룹장", m.role from groups g join profiles p on p.id = g.owner_id join group_members m on m.user_id = g.owner_id and m.group_id = g.id;
select count(*) as "a의 인증 남은 수(0)" from checkins where user_id = pg_temp.uid('a');

\echo '== 13. 회원 탈퇴 (b = 지금 그룹장) → 프로필·기록 삭제, 그룹장 넘어감'
set role authenticated; select pg_temp.as_user('b');
select pg_temp.try('select delete_my_account()') as "b 탈퇴";
reset role;
select (select count(*) from auth.users where id = pg_temp.uid('b')) as "b auth(0)",
       (select count(*) from profiles where id = pg_temp.uid('b')) as "b 프로필(0)",
       (select count(*) from checkins where user_id = pg_temp.uid('b')) as "b 인증(0)",
       (select p.nickname from groups g join profiles p on p.id = g.owner_id) as "새 그룹장";

\echo '== 14. 혼자 남은 그룹에서 나가면 그룹 삭제'
insert into auth.users (id, raw_user_meta_data) values (md5('solo')::uuid, '{"name":"솔로"}');
set role authenticated; select set_config('request.jwt.claim.sub', md5('solo'), false);
select id as solo_gid from create_group('혼자방') \gset
select pg_temp.try(format('select leave_group(%L)', :'solo_gid')) as "솔로 나가기";
reset role;
select count(*) as "혼자방 남음(0)" from groups where name = '혼자방';


\echo '== 16. 기기 등록: 성/이름 + 4자리 되찾기'
reset role;
insert into auth.users (id, raw_user_meta_data, email) values
  (md5('dev1')::uuid, '{"name":"천성우","family_name":"천","given_name":"성우"}', 'aaa@users.haenya.app'),
  (md5('dev2')::uuid, '{"name":"김민지","family_name":"김","given_name":"민지"}', 'bbb@users.haenya.app');
select nickname, family_name, given_name from profiles where id in (md5('dev1')::uuid, md5('dev2')::uuid) order by nickname;
set role authenticated; select set_config('request.jwt.claim.sub', md5('dev1'), false);
update profiles set terms_agreed_at = now() where id = md5('dev1')::uuid;
select invite_code as dcode, id as dgid from create_group('기기방') \gset
select pg_temp.try($$select set_my_pin('12a4')$$) as "잘못된 숫자 형식", pg_temp.try($$select set_my_pin('1234')$$) as "숫자 정하기";
select * from my_pin_status();
select pg_temp.try('select * from user_pins') as "숫자 표 직접 읽기";
select set_config('request.jwt.claim.sub', md5('dev2'), false);
select pg_temp.try(format('select join_group(%L)', :'dcode')) as "민지 합류", pg_temp.try($$select set_my_pin('9999')$$) as "민지 숫자";
reset role; set role anon; select set_config('request.jwt.claim.sub', '', false);
select display_name, given_name, can_pin from restore_candidates(lower(:'dcode'));
select * from verify_pin(md5('dev1')::uuid, '1234') as "맞는 숫자";
select status from verify_pin(md5('dev1')::uuid, '0000') as "틀린 숫자";
select string_agg(status, ' ') as "4번 더 틀림 → 마지막은 잠금 전" from (select (verify_pin(md5('dev1')::uuid, '0000')).status from generate_series(1,4)) x;
select status as "잠긴 뒤 맞는 숫자(LOCKED)" from verify_pin(md5('dev1')::uuid, '1234');
set role authenticated; select set_config('request.jwt.claim.sub', md5('dev2'), false);
select pg_temp.try(format('select reset_member_pin(%L, %L)', :'dgid', md5('dev1'))) as "그룹장 아닌 사람이 초기화";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select reset_member_pin(:'dgid', md5('dev2')::uuid) as temp_pin \gset
select length(:'temp_pin') as "임시 숫자 길이(4)";
reset role; set role anon;
select status as "민지 임시 숫자로 되찾기" from verify_pin(md5('dev2')::uuid, :'temp_pin');
select status as "비밀번호 맞추기(OK)" from verify_pin(md5('dev2')::uuid, :'temp_pin', 'new-password-from-server-xxxxxxxx');
reset role;
select encrypted_password = crypt('new-password-from-server-xxxxxxxx', encrypted_password) as "비밀번호 맞춰짐(t)" from auth.users where id = md5('dev2')::uuid;
select encrypted_password as pw_before from auth.users where id = md5('dev2')::uuid \gset
set role anon;
select status as "틀린 숫자 + 비밀번호(WRONG)" from verify_pin(md5('dev2')::uuid, '0000', 'attacker-password-xxxxxxxxxxxxxxxx');
select pg_temp.try($$select sync_login_password(md5('dev2')::uuid, 'attacker-password-xxxxxxxxxxxxxxxx')$$) as "직접 부르기(ERR)";
select status as "같은 비밀번호 다시(OK)" from verify_pin(md5('dev2')::uuid, :'temp_pin', 'new-password-from-server-xxxxxxxx');
reset role;
select encrypted_password = :'pw_before' as "같으면 그대로(t)" from auth.users where id = md5('dev2')::uuid;
set role anon;
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('dev2'), false);
select is_temp as "임시 표시(t)" from my_pin_status();
select pg_temp.try($$select set_my_pin('2468')$$) as "새 숫자", (select is_temp from my_pin_status()) as "임시 해제(f)";
select nickname as "보드에는 이름만" from group_week_board(:'dgid') order by 1;

\echo '== 18. 탭 묶음 함수'
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('dev1'), false);
select jsonb_array_length(t->'board') as board_rows, jsonb_typeof(t->'checkins') as checkins from group_tab(:'dgid') t;
select (t->'stats'->>'season_goal') is not null as has_stats, jsonb_array_length(t->'weeks') > 0 as has_weeks, jsonb_typeof(t->'photos') as photos from my_tab(:'dgid') t;
select set_config('request.jwt.claim.sub', md5('m'), false);
select jsonb_array_length(t->'board') as "다른 그룹 사람: 보드 0행" , jsonb_array_length(t->'checkins') as "인증 0" from group_tab(:'dgid') t;

\echo '== 19. 미리 만든 자리 → 처음 들어오기, 이전 기록 이어 붙이기'
reset role;
insert into auth.users (id, raw_user_meta_data, email) values
  (md5('ph1')::uuid, '{"name":"호","given_name":"호"}', 'ph1@users.haenya.app');
update profiles set is_placeholder = true where id = md5('ph1')::uuid;
insert into group_members (group_id, user_id, season_goal) values (:'dgid', md5('ph1')::uuid, 120);
insert into season_results (year, display_name, count, goal, source, group_id, user_id)
  values (extract(year from haenya_today())::int, '호', 108, 120, 'test', :'dgid', md5('ph1')::uuid);
set role anon; select set_config('request.jwt.claim.sub', '', false);
select display_name, can_pin, claimable from restore_candidates(:'dcode') order by 1;
select claim_account(md5('ph1')::uuid, lower(:'dcode')) as "처음 들어오기(이메일)";
select claim_account(md5('ph1')::uuid, :'dcode', 'claim-password-from-server-xxxxxxx') is not null as "처음 들어오기 + 비밀번호(t)";
select claim_account(md5('ph1')::uuid, 'WRONG123', 'attacker-password-xxxxxxxxxxxxxxxx') is null as "틀린 코드 + 비밀번호(null)";
reset role;
select encrypted_password = crypt('claim-password-from-server-xxxxxxx', encrypted_password) as "자리 비밀번호 맞춰짐(t)" from auth.users where id = md5('ph1')::uuid;
set role anon;
select claim_account(md5('ph1')::uuid, 'WRONG123') is null as "틀린 코드(null)";
select claim_account(md5('dev2')::uuid, :'dcode') is null as "숫자 있는 사람(null)";
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('ph1'), false);
select pg_temp.try($$update profiles set is_placeholder = false where id = auth.uid()$$) as "직접 못 바꿈(ERR)";
select season_count as "이전 108 + 0", season_goal from group_week_board(:'dgid') where is_me;
select pg_temp.try($$select set_my_pin('1357')$$) as "숫자 정하기";
reset role;
select is_placeholder as "자리 표시 해제(f)" from profiles where id = md5('ph1')::uuid;
set role anon;
select claim_account(md5('ph1')::uuid, :'dcode') is null as "숫자 정한 뒤 다시(null)";

\echo '== 20. 연간 목표만 그룹 (주간 목표 없음)'
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('dev1'), false);
select pg_temp.try(format('update groups set weekly_goal = null where id = %L', :'dgid')) as "그룹장이 주간 목표 없앰 (목표 고정이라 막힘 기대)";
reset role; update groups set weekly_goal = null where id = :'dgid';  -- 예전 그룹(건강모임)처럼: 운영자가 직접
set role authenticated;
select nickname, season_count, season_goal, weekly_goal, rank from group_week_board(:'dgid') order by rank, nickname;
select week_target is null as "초대 미리보기 목표 없음" from get_invite_preview(:'dcode');
select group_target is null as "결산 목표 없음" from group_week_summary(:'dgid');

\echo '== 21. 그룹 소식'
reset role; set role authenticated; select pg_temp.as_user('a');
select kind, data ->> 'actor_name' as actor, data ->> 'target_name' as target,
       data - 'actor_name' - 'target_name' as data
  from group_feed(:'gid', 200) order by id;
select pg_temp.try($$insert into group_events (group_id, kind) select id, 'x' from groups limit 1$$) as "직접 쓰기(ERR)";
select pg_temp.try($$delete from group_events$$) as "직접 지우기(ERR)";
select pg_temp.try($$select log_event(null, 'x', null, null)$$) as "기록 함수 직접 부르기(ERR)";
select pg_temp.as_user('m');
select count(*) as "다른 그룹 사람: 소식 0줄" from group_feed(:'gid');
-- 기기방(dgid): 이름 변경 · 목표 변경 · 숫자 초기화 · 자리 찾기 · 그룹 설정
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select kind, data ->> 'actor_name' as actor, data ->> 'target_name' as target,
       data - 'actor_name' - 'target_name' as data
  from group_feed(:'dgid', 200) order by id;
-- 인증 삭제 · 순위 역전 · 무소식
reset role;
update group_members set joined_at = now() - interval '9 days' where group_id = :'dgid';
set role authenticated; select set_config('request.jwt.claim.sub', md5('dev2'), false);
select counted from submit_checkin(:'dgid', :'dgid' || '/' || md5('dev2')::uuid || '/a.jpg', now());
select pg_temp.try(format('select send_nudge(%L, %L)', :'dgid', md5('dev1')::uuid)) as "인증 뒤 찌르기";
select pg_temp.try(format('select send_group_nudge(%L)', :'dgid')) as "얘들아";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select counted as "찔린 성우가 인증" from submit_checkin(:'dgid', :'dgid' || '/' || md5('dev1')::uuid || '/a.jpg', now());
select set_config('request.jwt.claim.sub', md5('dev2'), false);
select kind, data ->> 'actor_name' as actor, data ->> 'target_name' as target, data - 'actor_name' - 'target_name' as data
  from group_feed(:'dgid', 200) where kind not in ('join', 'pin_reset', 'seat', 'weekly_goal') order by created_at, id;
delete from checkins where group_id = :'dgid' and user_id = auth.uid();
reset role; update group_members set season_goal = 5 where group_id = :'dgid' and user_id = md5('dev2')::uuid; set role authenticated;
select kind, data - 'actor_name' as data from group_feed(:'dgid', 3) order by id;
-- 민지(0/5)가 다시 인증 → 20% > 성우 1/10 → 성우를 제친다
select counted from submit_checkin(:'dgid', :'dgid' || '/' || md5('dev2')::uuid || '/b.jpg', now());
select kind, data ->> 'actor_name' as actor, data - 'actor_name' as data from group_feed(:'dgid', 1);
select count(*) as "무소식 두 번 읽어도 중복 없음" from group_feed(:'dgid', 200) where kind = 'silence';
-- 그룹이 통째로 지워질 때 오류 없이 (마지막 멤버 나가기)
reset role; set role authenticated; select pg_temp.as_user('m');
select invite_code as xcode, id as xgid from create_group('혼자방') \gset
select counted from submit_checkin(:'xgid', :'xgid' || '/' || pg_temp.uid('m') || '/a.jpg', now());
select pg_temp.try(format('select leave_group(%L)', :'xgid')) as "혼자 나가기(그룹 삭제) ok";
reset role; select count(*) as "지워진 그룹 소식 0" from group_events where group_id = :'xgid';

\echo '== 22. 인증 사진만 지우기 (횟수 유지)'
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('dev2'), false);
select season_count as "지우기 전 누적" from group_week_board(:'dgid') where is_me;
select id as pcid from checkins where group_id = :'dgid' and user_id = auth.uid() and counted \gset
select pg_temp.try(format('select remove_checkin_photo(%L)', :'pcid')) as "사진만 지우기 ok";
select season_count as "누적 그대로", week_count as "이번 주 그대로" from group_week_board(:'dgid') where is_me;
select jsonb_array_length(my_tab(:'dgid') -> 'photos') as "내 사진 목록에서 빠짐(0)";
select (my_tab(:'dgid') -> 'days') @> to_jsonb(array[(select check_date from checkins where id = :'pcid')]) as "잔디 도장으로 남음(t)";
select jsonb_array_length(group_tab(:'dgid') -> 'checkins') as "그룹 사진에서도 빠짐";
select kind, data - 'actor_name' - 'date' as data from group_feed(:'dgid', 1);
select pg_temp.try(format('select remove_checkin_photo(%L)', :'pcid')) as "두 번은 안 됨(ERR)";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select pg_temp.try(format('select remove_checkin_photo(%L)', :'pcid')) as "남의 인증은 안 됨(ERR)";

-- 초대 코드 없이 되찾기: 그룹 목록 + 그룹의 멤버 (코드는 안 나온다, claimable 항상 false)
select count(*) as "검색어 없으면 그룹 안 보임(0)" from restore_groups();
select count(*) as "한 글자는 안 됨(0)" from restore_groups('기');
select name, member_count from restore_groups('기기') order by name;
select count(*) as "중간 글자로는 못 찾음(0)" from restore_groups('인방');
select name as "앞 두 글자 + 대소문자·공백 무시" from restore_groups('  운동 ') order by name;
select display_name, can_pin, claimable from restore_candidates_by_group((select id from groups order by created_at limit 1)) order by 1;

\echo '== 23. 연말 2+1 이벤트 (12-01~12-31, 연속 짝수째 날 +1, 올해 누적에만)'
reset role;
delete from checkins where group_id = :'dgid' and user_id = md5('dev1')::uuid;
insert into checkins (group_id, user_id, check_date, photo_path, date_verified, counted)
select :'dgid', md5('dev1')::uuid, d::date, :'dgid' || '/' || md5('dev1')::uuid || '/' || d::date || '.jpg', true, true
from unnest(array['2026-11-29','2026-11-30','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-07','2026-12-08','2027-01-01']) d;
-- 11월 기록은 안 본다, 12-02부터 연속: 12-03·12-05 보너스, 하루 쉬고 12-07부터 다시: 12-08 보너스. 1월은 끝
select string_agg(check_date::text, ' ' order by check_date) as "보너스 날(12-03 12-05 12-08 기대)" from event_bonus(:'dgid');
set role authenticated; select set_config('request.jwt.claim.sub', md5('dev1'), false);
select (my_tab(:'dgid') ->> 'bonus') as "my_tab 보너스(3)",
       (select count(*) from jsonb_array_elements(my_tab(:'dgid') -> 'photos') p where (p ->> 'bonus')::boolean) as "황금별 사진(3)";
reset role;
delete from checkins where group_id = :'dgid' and user_id = md5('dev1')::uuid and check_date = '2026-12-04';
select string_agg(check_date::text, ' ' order by check_date) as "12-04 지우면(12-03 12-08)" from event_bonus(:'dgid');

\echo '== 24. 토스 미니앱 계정 (t…@toss.haenya.app, 숫자 없음)'
reset role;
insert into auth.users (id, raw_user_meta_data, email) values (md5('toss1')::uuid, '{"toss":true}', 'tabc@toss.haenya.app');
select nickname as "토스 첫 프로필(친구)", given_name is null as "이름 비어 있음" from profiles where id = md5('toss1')::uuid;
set role authenticated; select set_config('request.jwt.claim.sub', md5('toss1'), false);
update profiles set family_name = '박', given_name = '토스', nickname = '박토스', terms_agreed_at = now() where id = md5('toss1')::uuid;
select pg_temp.try(format('select join_group(%L)', :'dcode')) as "토스 계정 웹 그룹 합류";
reset role; set role anon; select set_config('request.jwt.claim.sub', '', false);
select display_name, can_pin, claimable, toss from restore_candidates(:'dcode') order by 1;
select display_name, toss from restore_candidates_by_group(:'dgid') order by 1;
select status as "토스 계정은 숫자 되찾기 안 됨" from verify_pin(md5('toss1')::uuid, '1234');
reset role;

\echo '== 25. 내 시작일 (이전 기록 있으면 1월 1일, 없으면 들어온 날)'
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('toss1'), false);
select start_date = to_check_date((select joined_at from group_members where user_id = md5('toss1')::uuid)) as "새로 온 사람 = 들어온 날(t)"
  from group_week_board(:'dgid') where is_me;
reset role;
select b.start_date = date_trunc('year', haenya_today())::date as "이전 기록 있는 사람 = 1월 1일(t)"
  from season_results sr, lateral (select set_config('request.jwt.claim.sub', sr.user_id::text, false)) x, group_week_board(sr.group_id) b
  where b.user_id = sr.user_id and sr.year = extract(year from haenya_today()) limit 1;

\echo '== 26. 모찌 캐릭터 인증: 운동·사진 공개 여부 (2026-12-03)'
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('toss1'), false);
update profiles set mochi = '{"b1":"#FFF4E4","b2":"#FFC9B5","grad":"belly","band":"#E0361C"}' where id = md5('toss1')::uuid;
select pg_temp.try($$update profiles set mochi = to_jsonb(repeat('x', 300)) where id = md5('toss1')::uuid$$) as "너무 긴 모찌 설정(ERR)";
select pg_temp.try(format('select submit_checkin(%L, %L, now(), %L, false)', :'dgid', :'dgid' || '/' || md5('toss1')::uuid || '/m.jpg', 'dance')) as "없는 운동(ERR BAD_EXERCISE)";
select counted from submit_checkin(:'dgid', :'dgid' || '/' || md5('toss1')::uuid || '/m.jpg', now(), 'yoga', false);
select exercise as "저장된 운동(yoga)", photo_public as "사진 공개(f)" from checkins where photo_path like '%/m.jpg';
select (select c ->> 'photo_path' is not null from jsonb_array_elements(group_tab(:'dgid') -> 'checkins') c where c ->> 'user_id' = md5('toss1')::uuid::text) as "나는 내 사진 경로 보임(t)",
       checkin_photo_visible(:'dgid' || '/' || md5('toss1')::uuid || '/m.jpg') as "공개 함수(f)";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select (select c ->> 'photo_path' is null from jsonb_array_elements(group_tab(:'dgid') -> 'checkins') c where c ->> 'user_id' = md5('toss1')::uuid::text) as "남한텐 경로 숨김(t)",
       (select c ->> 'exercise' from jsonb_array_elements(group_tab(:'dgid') -> 'checkins') c where c ->> 'user_id' = md5('toss1')::uuid::text) as "운동(yoga)",
       group_tab(:'dgid') -> 'mochi' ? md5('toss1')::uuid::text as "모찌 설정 보임(t)",
       checkin_photo_visible(:'dgid' || '/' || md5('toss1')::uuid || '/m_t.jpg') as "남이 작은 사진(f)";
select pg_temp.try(format('select set_checkin_photo_public(%L, true)', (select id from checkins where photo_path like '%/m.jpg'))) as "남의 인증 공개 바꾸기(ERR)";
select set_config('request.jwt.claim.sub', md5('toss1'), false);
select pg_temp.try(format('select set_checkin_photo_public(%L, true)', (select id from checkins where photo_path like '%/m.jpg'))) as "내 인증 공개로(ok)";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select checkin_photo_visible(:'dgid' || '/' || md5('toss1')::uuid || '/m_t.jpg') as "공개 후 남도 봄(t)";
select data ->> 'exercise' as "소식에 운동(yoga)" from group_events where kind = 'checkin' and actor = md5('toss1')::uuid;
reset role;

\echo '== 26-1. 내 사진 나만 보기 (2026-12-15)'
set role authenticated; select set_config('request.jwt.claim.sub', md5('toss1'), false);
update profiles set photos_private = true where id = md5('toss1')::uuid;
select (select (c ->> 'shown')::boolean from jsonb_array_elements(my_tab(:'dgid') -> 'photos') c where c ->> 'photo_path' like '%/m.jpg') as "켜면 내 탭 shown(f)",
       (select c ->> 'photo_path' is not null from jsonb_array_elements(group_tab(:'dgid') -> 'checkins') c where c ->> 'user_id' = md5('toss1')::uuid::text) as "나는 계속 봄(t)";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select (select c ->> 'photo_path' is null from jsonb_array_elements(group_tab(:'dgid') -> 'checkins') c where c ->> 'user_id' = md5('toss1')::uuid::text) as "남한텐 경로 숨김(t)",
       checkin_photo_visible(:'dgid' || '/' || md5('toss1')::uuid || '/m_t.jpg') as "남이 사진 파일(f)",
       pg_temp.try($$update profiles set photos_private = false where id = md5('toss1')::uuid$$) as "남의 설정 바꾸기(ok지만 0줄)";
select photos_private(md5('toss1')::uuid) as "여전히 켜짐(t)";
select set_config('request.jwt.claim.sub', md5('toss1'), false);
update profiles set photos_private = false where id = md5('toss1')::uuid;
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select checkin_photo_visible(:'dgid' || '/' || md5('toss1')::uuid || '/m_t.jpg') as "끄면 한 장 설정대로 다시 봄(t)";
reset role;

\echo '== 27. 공개 순위: 리그 · 전체 (2026-12-15부터 웹 계정도)'
reset role;
insert into auth.users (id, raw_user_meta_data, email)
select md5('lg' || i)::uuid, '{"toss":true}', 'lg' || i || '@toss.haenya.app' from generate_series(1, 22) i;
update profiles set given_name = '리' || substr(id::text, 1, 2), terms_agreed_at = now() where id in (select md5('lg' || i)::uuid from generate_series(1, 22) i);
-- 한 명만 열어도 가입을 마친 사람이 모두 들어간다 (2026-12-16)
insert into auth.users (id, raw_user_meta_data, email) values (md5('lgx')::uuid, '{"toss":true}', 'lgx@toss.haenya.app');
update profiles set given_name = null, terms_agreed_at = null where id = md5('lgx')::uuid;
set role authenticated; select set_config('request.jwt.claim.sub', md5('lg1'), false);
select league_board() is not null as "열림(t)";
reset role;
select (select count(*) from profiles p where league_eligible(p, null)) = (select count(*) from league_members where week = week_start(haenya_today())) as "모두 들어감(t)",
       not exists (select 1 from league_members where user_id = md5('lgx')::uuid) as "가입 덜 마친 사람 빠짐(t)";
select bool_and(n = 20 or league = last) as "마지막 리그 말고는 20명(t)", max(n) <= 20 as "20명 안 넘음(t)"
from (select league, count(*) n, max(league) over () as last from league_members where week = week_start(haenya_today()) group by league) q;
-- 나중에 가입한 사람도 남이 열면 들어간다
update profiles set given_name = '늦은', terms_agreed_at = now() where id = md5('lgx')::uuid;
select league as lg1_league from league_members where user_id = md5('lg1')::uuid \gset
set role authenticated; select set_config('request.jwt.claim.sub', md5('lg1'), false);
select (league_board() ->> 'league')::int = :lg1_league as "다시 열어도 같은 리그(t)";
reset role; select exists (select 1 from league_members where user_id = md5('lgx')::uuid) as "나중 가입도 들어감(t)"; set role authenticated;
select (everyone_board() ->> 'total')::int > 0 as "전체 있음", everyone_board() -> 'me' ->> 'rank' is not null as "내 자리";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select league_board() is not null as "웹 계정도 리그(t)", everyone_board() is not null as "웹 계정도 전체(t)";
select (select bool_and(r ? 'mochi' and r ? 'exercise' and not (r ? 'photo_path')) from jsonb_array_elements(league_board() -> 'rows') r) as "리그 줄: 캐릭터·운동만, 사진 없음(t)";
select set_config('request.jwt.claim.sub', md5('lg1'), false);
select jsonb_typeof(recent_public()) as "방금 한 사람 목록(array)",
       (select bool_and(not (x ? 'photo_path') and not (x ? 'group_id') and not (x ? 'user_id')) from jsonb_array_elements(recent_public(10)) x) is not false as "사진·그룹·아이디 없음(t)";
select jsonb_array_length(recent_public(99)) <= 10 as "최대 10줄(t)";
reset role; update profiles set given_name = '유일' where id = md5('dev1')::uuid; set role authenticated;
select (select count(*) from jsonb_array_elements(recent_public(10)) x where x ->> 'name' = '유일') = 1 as "남에겐 보임(t)";
select (select count(*) from jsonb_array_elements(recent_public(10)) x group by x ->> 'name', x ->> 'at' having count(*) > 1 limit 1) is null as "한 사람 한 줄(t)";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select (select count(*) from jsonb_array_elements(recent_public(10)) x where x ->> 'name' = '유일') = 0 as "나는 안 나옴(t)";
reset role; update profiles set given_name = '성우' where id = md5('dev1')::uuid; set role authenticated;
select pg_temp.try($$select week_count_of(auth.uid(), current_date)$$) as "내부 함수 막힘";
reset role;
select user_id as lgmate from league_members where league = :lg1_league and user_id <> md5('lg1')::uuid order by user_id limit 1 \gset
set role authenticated; select set_config('request.jwt.claim.sub', md5('lg1'), false);
select jsonb_array_length(league_board() -> 'rows') as lgsize \gset
select set_config('request.jwt.claim.sub', :'lgmate', false);
update profiles set league_off = true where id = auth.uid();
select league_board() is null as "빠지기 고르면 null(t)";
select set_config('request.jwt.claim.sub', md5('lg1'), false);
select jsonb_array_length(league_board() -> 'rows') = :lgsize - 1 as "빠진 사람 안 보임(t)";
select pg_temp.try($$select league_eligible(p, null) from profiles p$$) as "내부 함수 막힘(ERR)";
reset role; update profiles set league_off = false where id = :'lgmate'::uuid;

\echo '== 28. 이름 금지어'
set role authenticated; select set_config('request.jwt.claim.sub', md5('lg3'), false);
select pg_temp.try($$update profiles set given_name = '시1 발' where id = auth.uid()$$) as "욕설 이름(ERR NAME_BANNED)";
select pg_temp.try($$update profiles set family_name = '개', given_name = '새끼' where id = auth.uid()$$) as "성+이름 합쳐서(ERR NAME_BANNED)";
select pg_temp.try($$update profiles set given_name = '민지' where id = auth.uid()$$) as "보통 이름(ok)";
select pg_temp.try($$update profiles set league_off = true where id = auth.uid()$$) as "이름 안 바꾸는 수정(ok)";
select name_banned('운영자 민지') as "사칭(t)", name_banned('토스') as "토스 한 단어(f)", name_banned('시바견') as "시바견(f)";
select pg_temp.try($$select create_group('ㅅㅂ 모임')$$) as "그룹 이름(ERR NAME_BANNED)";
reset role;

\echo '== 29. 그룹 옮기기 (기록 유지)'
set role authenticated; select set_config('request.jwt.claim.sub', md5('lg3'), false);
select (create_group('옮길 그룹')).invite_code as code_a \gset
select set_config('request.jwt.claim.sub', md5('lg4'), false);
select (create_group('새 그룹')).invite_code as code_b \gset
reset role;
insert into checkins (group_id, user_id, check_date, photo_path, date_verified, counted)
select g.id, md5('lg3')::uuid, current_date - i, g.id || '/' || md5('lg3')::uuid || '/mv' || i || '.jpg', true, true
from groups g, generate_series(1, 3) i where g.invite_code = :'code_a';
update group_members set joined_at = now() - interval '20 days', season_goal = 150 where user_id = md5('lg3')::uuid;
set role authenticated; select set_config('request.jwt.claim.sub', md5('lg3'), false);
select pg_temp.try(format('select join_group(%L)', :'code_b')) as "그냥 합류는 막힘(ERR ALREADY_IN_GROUP)";
select (move_group(:'code_b')).name as "옮긴 그룹(새 그룹)";
reset role;
select count(*) as "기록 따라옴(3)" from checkins c join groups g on g.id = c.group_id where c.user_id = md5('lg3')::uuid and g.invite_code = :'code_b';
select not exists (select 1 from groups where invite_code = :'code_a') as "혼자였던 그룹은 지워짐(t)";
select season_goal as "목표 유지(150)", joined_at < now() - interval '19 days' as "들어온 날 유지(t)" from group_members where user_id = md5('lg3')::uuid;
set role authenticated; select set_config('request.jwt.claim.sub', md5('lg4'), false);
select checkin_photo_visible((select photo_path from checkins where photo_path like '%/mv1.jpg')) as "새 그룹 친구가 사진 봄(t)";
select (move_group(:'code_b')).name as "이미 그 그룹이면 그대로(새 그룹)";
reset role;

\echo '== 30. 초대장 (3일, 새 멤버는 초대장으로만)'
reset role;
drop trigger test_invite_shim on public.groups;
insert into auth.users (id, email) values (md5('iv1')::uuid, 'iv1@toss.haenya.app'), (md5('iv2')::uuid, 'iv2@toss.haenya.app'), (md5('iv3')::uuid, 'iv3@toss.haenya.app');
update profiles set given_name = '초' || substr(id::text, 1, 2), terms_agreed_at = now() where id in (md5('iv1')::uuid, md5('iv2')::uuid, md5('iv3')::uuid);
set role authenticated; select set_config('request.jwt.claim.sub', md5('iv1'), false);
select (create_group('초대 그룹')).invite_code as gcode \gset
select create_invite((select group_id from group_members where user_id = auth.uid())) as tok \gset
select length(:'tok') as "초대장 길이(10)", create_invite((select group_id from group_members where user_id = auth.uid())) = :'tok' as "곧바로 또 누르면 같은 초대장(t)";
select invite_state as "초대장 상태(invite)", group_name from get_invite_preview(lower(:'tok'));
select invite_state as "그룹 코드 상태(group)" from get_invite_preview(:'gcode');
select set_config('request.jwt.claim.sub', md5('iv2'), false);
select pg_temp.try(format('select join_group(%L)', :'gcode')) as "그룹 코드로 새 합류(ERR INVITE_NEEDED)";
select pg_temp.try(format('select create_invite(%L)', (select group_id from get_invite_preview(:'tok')))) as "남의 그룹 초대장 만들기(ERR NOT_A_MEMBER)";
select (join_group(:'tok')).name as "초대장으로 합류(초대 그룹)";
select (join_group(:'gcode')).name as "멤버는 그룹 코드로도 그대로(초대 그룹)";
reset role;
update invites set expires_at = now() - interval '1 minute' where token = :'tok';
set role authenticated; select set_config('request.jwt.claim.sub', md5('iv3'), false);
select invite_state as "기한 지난 초대장(expired)" from get_invite_preview(:'tok');
select pg_temp.try(format('select join_group(%L)', :'tok')) as "기한 지난 초대장 합류(ERR INVITE_EXPIRED)";
select count(*) as "되찾기 목록은 초대장으로도(2)" from restore_candidates(:'tok');
select pg_temp.try($$select * from invites$$) as "초대장 표 직접 읽기(0줄 또는 ERR)";
select pg_temp.try(format('select resolve_invite(%L)', :'tok')) as "내부 함수(ERR)";
reset role;

\echo '== 31. 웹 계정 → 토스로 옮기기 (2026-12-06)'
reset role;
insert into auth.users (id, email) values (md5('mv_t')::uuid, 'tmove@toss.haenya.app');
update profiles set given_name = '임시', terms_agreed_at = now() where id = md5('mv_t')::uuid;
set role authenticated; select set_config('request.jwt.claim.sub', md5('mv_t'), false);
select pg_temp.try('select create_toss_move_code()') as "토스 계정이 코드 만들기(ERR MOVE_WEB_ONLY)";
select (create_group('임시 그룹')).name as "토스에서 따로 만든 그룹";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select my_toss_link() as "옮기기 전(f)";
select move_code as mcode from create_toss_move_code() \gset
select length(:'mcode') as "코드 길이(8)";
select :'mcode' ~ '^[A-HJ-NP-Z2-9]{8}$' as "헷갈리는 글자 없음(t)";
select pg_temp.try(format('select toss_move_preview(%L)', :'mcode')) as "웹 계정이 미리 보기(ERR MOVE_ALREADY)";
select set_config('request.jwt.claim.sub', md5('mv_t'), false);
select pg_temp.try('select toss_move_preview(''ZZZZZZZZ'')') as "틀린 코드(ERR MOVE_CODE_INVALID)";
select display_name as "누구 기록(성우)", group_name is not null as "그룹 이름(t)", my_checkins as "지금 토스 인증(0)"
  from toss_move_preview(lower(substr(:'mcode', 1, 4) || '-' || substr(:'mcode', 5)));
select pg_temp.try(format('select link_toss_account(%L)', :'mcode')) as "옮기기(ok)";
reset role;
select count(*) as "토스 계정 지워짐(0)" from auth.users where id = md5('mv_t')::uuid;
select count(*) as "토스에서 만든 그룹도 지워짐(0)" from groups where name = '임시 그룹';
select group_id as mvgid from group_members where user_id = md5('dev1')::uuid \gset
select expires_at > now() + interval '9 minutes' as "코드 10분(t)" from toss_move_codes where user_id = md5('dev1')::uuid;
select user_id = md5('dev1')::uuid as "연결 = 성우(t)" from toss_links where toss_email = 'tmove@toss.haenya.app';
select is_toss_user(md5('dev1')::uuid) as "옮긴 계정은 리그 대상(t)";
set role anon; select set_config('request.jwt.claim.sub', '', false);
select toss_login_email('tmove@toss.haenya.app') as "토스 로그인 → 웹 계정 이메일(aaa@users)", toss_login_email('tnone@toss.haenya.app') is null as "연결 없음(t)";
select pg_temp.try('select * from toss_links') as "연결 표 직접 읽기(ERR)";
select pg_temp.try('select my_toss_link()') as "비로그인 my_toss_link(ERR)";
select can_pin as "웹 되찾기 목록에 그대로(t)", toss as "토스 표시 아님(f)" from restore_candidates_by_group(:'mvgid') where user_id = md5('dev1')::uuid;
reset role; set role authenticated; select set_config('request.jwt.claim.sub', md5('dev1'), false);
select my_toss_link() as "옮긴 뒤(t)";
reset role;
insert into auth.users (id, email) values (md5('mv_t2')::uuid, 'tmove2@toss.haenya.app');
set role authenticated; select set_config('request.jwt.claim.sub', md5('mv_t2'), false);
select pg_temp.try(format('select link_toss_account(%L)', :'mcode')) as "한 번 쓴 코드(ERR MOVE_CODE_INVALID)";
reset role;

-- 13. 운영자 대시보드
reset role;
insert into public.admins (user_id) values (md5('dev1')::uuid) on conflict do nothing;
set role authenticated; select set_config('request.jwt.claim.sub', md5('mv_t2'), false);
select pg_temp.try('select admin_dashboard()') as "관리자 아님(ERR NOT_ADMIN)";
select is_admin() as "관리자 아님(f)";
select pg_temp.try('select * from admins') as "admins 직접 읽기(0행 또는 ERR)";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select is_admin() as "관리자(t)";
select (d -> 'summary' ->> 'users')::int > 0 as "회원 수(t)", (d -> 'summary' ->> 'unfinished') is not null as "가입 멈춤 칸(t)", (d -> 'summary' ->> 'moved')::int >= 1 as "옮긴 사람(t)", jsonb_array_length(d -> 'daily') as "30일(30)",
       jsonb_array_length(d -> 'members') > 0 as "회원 목록(t)", (d -> 'summary' ->> 'push_on') is not null as "알림 켠 수 칸(t)", (d -> 'members' -> 0) ? 'push' as "회원 알림 칸(t)"
  from (select admin_dashboard() d) x;
set role anon; select set_config('request.jwt.claim.sub', '', false);
select pg_temp.try('select admin_dashboard()') as "비로그인(ERR)";
reset role;

\echo '== 40. 그해 목표: 들어온 해엔 저장된 목표, 다음 해부터 150 (2026-12-12)'
select season_goal_for(10, now()) as "올해 들어옴(10)", season_goal_for(10, now() - interval '400 days') as "작년에 들어옴(150)",
       season_goal_for(200, now() - interval '400 days') as "작년 각자 목표도 새해엔(150)";
select user_id as goaluid from group_members where group_id = :'gid' limit 1 \gset
update group_members set season_goal = 10, joined_at = now() - interval '400 days' where user_id = :'goaluid';
select season_goal as "순위표 목표(150)" from group_week_board(:'gid') where user_id = :'goaluid';

\echo '== 41. 숫자 4자리 하루 15번 틀리면 그날 잠금 (2026-12-12)'
reset role;
insert into auth.users (id, email) values (md5('pinday')::uuid, 'pinday@users.haenya.app');
insert into user_pins (user_id, pin_hash, day_fails, day_since) values (md5('pinday')::uuid, crypt('2580', gen_salt('bf', 4)), 13, now() - interval '1 hour');
set role anon; select set_config('request.jwt.claim.sub', '', false);
select status as "14번째 틀림(WRONG)" from verify_pin(md5('pinday')::uuid, '0000');
select status as "맞는 숫자(OK, 아직 안 잠김)" from verify_pin(md5('pinday')::uuid, '2580');
reset role;
update user_pins set day_fails = 14, day_since = now() - interval '1 hour' where user_id = md5('pinday')::uuid;
set role anon;
select status as "15번째 틀림(WRONG)" from verify_pin(md5('pinday')::uuid, '0000');
select status as "그날은 맞아도(LOCKED)" from verify_pin(md5('pinday')::uuid, '2580');
reset role;
select locked_until > now() + interval '20 hours' as "약 하루 잠금(t)" from user_pins where user_id = md5('pinday')::uuid;
update user_pins set locked_until = null, day_fails = 14, day_since = now() - interval '25 hours' where user_id = md5('pinday')::uuid;
set role anon;
select status as "하루 지나면 처음부터(WRONG)" from verify_pin(md5('pinday')::uuid, '0000');
reset role;
select day_fails as "다시 1부터(1)", locked_until is null as "안 잠김(t)" from user_pins where user_id = md5('pinday')::uuid;

\echo '== 42. 안 쓰는 표·함수 정리 (2026-12-12)'
reset role;
select count(*) as "남은 표(0)" from pg_tables where schemaname = 'public' and tablename in ('reactions', 'push_tokens', 'transfer_tokens');
select count(*) as "남은 함수(0)" from pg_proc where proname in ('create_transfer_token', 'redeem_transfer_token', 'kakao_unlink_target');

\echo '== 43. 나의 1년 카드 · 그룹 사진 영상 (2026-12-12)'
reset role;
select group_id as ygid, user_id as yme from checkins where photo_path like '%/m.jpg' \gset
select user_id as yother from group_members where group_id = :'ygid' and user_id <> :'yme' limit 1 \gset
select id as ynot from groups where id not in (select group_id from group_members where user_id = :'yme') limit 1 \gset
update checkins set photo_public = false where photo_path like '%/m.jpg';
set role authenticated; select set_config('request.jwt.claim.sub', :'yme', false);
select (d ->> 'year')::int = extract(year from haenya_today())::int as "올해(t)", jsonb_array_length(d -> 'days') >= 1 as "인정된 날 있음(t)",
       (select count(*) from jsonb_array_elements(d -> 'days') x where x ->> 'photo' like '%/m.jpg') as "나만 보기 사진도 내 카드엔(1)",
       (d ->> 'goal')::int > 0 as "그해 목표(t)", d ? 'legacy' and d ? 'bonus' as "옛 기록·보너스 칸(t)"
  from (select my_year(:'ygid') d) x;
select my_year(:'ynot') is null as "내 그룹 아님(t)", my_year(:'ygid', 2001) -> 'days' = '[]'::jsonb as "기록 없는 해(t)";
select count(*) filter (where photo_path like '%/m.jpg') as "내 숨긴 사진은 나한텐 나옴(1)" from group_year_photos(:'ygid');
select set_config('request.jwt.claim.sub', :'yother', false);
select count(*) filter (where photo_path like '%/m.jpg') as "남의 숨긴 사진은 안 나옴(0)", count(*) > 0 as "공개 사진은 나옴(t)" from group_year_photos(:'ygid');
select count(*) as "남의 그룹 사진(0)" from group_year_photos(:'ynot');
set role anon; select set_config('request.jwt.claim.sub', '', false);
select pg_temp.try(format('select * from group_year_photos(%L)', :'ygid')) as "비로그인(ERR)";
reset role;

\echo '== 44. 자동 백업 계정 (2026-12-12)'
reset role;
insert into auth.users (id, email) values (md5('bk')::uuid, 'backup@system.haenya.app');
set role authenticated; select set_config('request.jwt.claim.sub', md5('bk'), false);
select is_backup_user() as "등록 전(f)", pg_temp.try('select backup_dump()') as "등록 전 백업(ERR NOT_ALLOWED)";
reset role;
insert into backup_users (user_id) values (md5('bk')::uuid);
select count(*) as all_checkins, count(*) filter (where not photo_removed) as kept_photos from checkins \gset
set role authenticated; select set_config('request.jwt.claim.sub', md5('bk'), false);
select is_backup_user() as "등록 후(t)",
       (d -> 'tables') ? 'checkins' and (d -> 'tables') ? 'profiles' and (d -> 'tables') ? 'auth.users' as "표들 들어감(t)",
       (d -> 'tables') ? 'backup_log' as "백업 기록표는 뺌(f)",
       jsonb_array_length(d -> 'tables' -> 'checkins') = :all_checkins as "인증 전부(t)"
  from (select backup_dump() d) x;
select (select count(*) from backup_photo_paths()) = :kept_photos as "사진 경로 전부(t)";
select pg_temp.try($$select backup_report('db', true, '{"bytes": 1}')$$) as "기록 남기기(ok)";
select count(*) as "백업 계정 표 직접 읽기(0)" from backup_users;
select set_config('request.jwt.claim.sub', md5('a'), false);
select is_backup_user() as "일반 회원(f)", pg_temp.try('select backup_dump()') as "일반 회원 백업(ERR NOT_ALLOWED)",
       pg_temp.try('select count(*) from backup_photo_paths()') as "일반 회원 사진 목록(ERR)",
       pg_temp.try($$select backup_report('db', true)$$) as "일반 회원 기록(ERR)";
select count(*) as "백업 기록 직접 읽기(0)" from backup_log;
set role anon; select set_config('request.jwt.claim.sub', '', false);
select pg_temp.try('select backup_dump()') as "비로그인(ERR)";
reset role;
select count(*) as "백업 기록 1줄(1)" from backup_log;

\echo '== 50. 홍보 페이지 이탈 기록 (2026-12-16)'
set role anon; select set_config('request.jwt.claim.sub', '', false);
select pg_temp.try($$select log_funnel('visitor0001', '2027', 'view', 'threads')$$) as "비로그인 봄(ok)";
select pg_temp.try($$select log_funnel('visitor0001', '2027', 'view', 'threads')$$) as "두 번 봄(ok)";
select pg_temp.try($$select log_funnel('visitor0001', '2027', 'start', 'threads')$$) as "시작 누름(ok)";
select pg_temp.try($$select log_funnel('visitor0002', '2027', 'view', 'Insta<script>')$$) as "이상한 출처(ok)";
select pg_temp.try($$select log_funnel('x', '2027', 'view', 'a')$$) as "짧은 번호 무시(ok)";
select pg_temp.try($$select log_funnel('visitor0003', '2027', 'hack', 'a')$$) as "없는 단계 무시(ok)";
select pg_temp.try('select count(*) from page_funnel') as "직접 읽기(ERR 또는 0)";
select pg_temp.try($$select admin_funnel('2027', 30)$$) as "비로그인 운영자 표(ERR)";
set role authenticated; select set_config('request.jwt.claim.sub', md5('a'), false);
select pg_temp.try($$select log_funnel('visitor0001', '2027', 'signup', 'threads')$$) as "가입 끝(ok)";
select pg_temp.try($$select admin_funnel('2027', 30)$$) as "회원 운영자 표(ERR NOT_ADMIN)";
select set_config('request.jwt.claim.sub', md5('dev1'), false);
select (d -> 'total' ->> 'view')::int as "본 사람(2)", (d -> 'total' ->> 'start')::int as "시작(1)", (d -> 'total' ->> 'signup')::int as "가입(1)",
       (d -> 'total' ->> 'checkin')::int = (select count(*) from (select 1 from checkins where user_id = md5('a')::uuid limit 1) z) as "첫 인증 = a의 인증 유무(t)", jsonb_array_length(d -> 'by_src') as "출처 2곳(2)",
       (select string_agg(e ->> 'src', ',' order by e ->> 'src') from jsonb_array_elements(d -> 'by_src') e) as "출처(instascript,threads)"
  from (select admin_funnel('2027', 30) d) x;
set role anon; select set_config('request.jwt.claim.sub', '', false);
select pg_temp.try($$select log_funnel('visitor0004', '2027', 'view', 'direct')$$) as "처음엔 direct(ok)";
select pg_temp.try($$select log_funnel('visitor0004', '2027', 'view', 'threads')$$) as "나중에 threads(ok)";
select pg_temp.try($$select log_funnel('visitor0004', '2027', 'view', 'insta')$$) as "또 다른 출처(ok)";
reset role;
select src as "direct → threads, 그 뒤 유지(threads)" from page_funnel where vid = 'visitor0004';
select count(*) as "기록 줄 수(5)" from page_funnel;

\echo '== 51. 테스트 계정은 이탈 기록·운영자 숫자에서 빠진다 (2026-12-17)'
reset role;
insert into auth.users (id) values (md5('tt1')::uuid) on conflict do nothing;
update profiles set family_name = '테', given_name = '스트', nickname = '테스트' where id = md5('tt1')::uuid;
set role anon; select set_config('request.jwt.claim.sub', '', false);
select pg_temp.try($$select log_funnel('visitortest1', 'home', 'view', 'direct')$$) as "테스트 기기 봄(ok)";
set role authenticated; select set_config('request.jwt.claim.sub', md5('tt1'), false);
select pg_temp.try($$select log_funnel('visitortest1', 'home', 'signup', 'direct')$$) as "테스트 계정 가입(ok)";
reset role;
select count(*) as "테스트 기기 기록 지워짐(0)" from page_funnel where vid = 'visitortest1';
select is_test_user(md5('tt1')::uuid) as "테스트 계정(t)", is_test_user(md5('a')::uuid) as "일반(f)";
set role authenticated; select set_config('request.jwt.claim.sub', md5('dev1'), false);
select not exists (select 1 from jsonb_array_elements(d -> 'members') m where m ->> 'name' = '테스트') as "운영자 목록에 없음(t)" from (select admin_dashboard() d) x;
reset role;
-- 가입 기록이 있는 일반 계정을 지우면 그 기기 기록도 지워진다
select count(*) > 0 as "a 기기 기록 있음(t)" from page_funnel where vid = 'visitor0001';
delete from auth.users where id = md5('a')::uuid;
select count(*) as "계정 지우면 기기 기록도 지움(0)" from page_funnel where vid = 'visitor0001';

-- 2026-12-19 첫 화면 숫자(로그인 전): 손님도 부를 수 있고, 사진 경로·그룹은 안 준다
set role anon;
select (public.landing_pulse() ? 'recent') and (public.landing_pulse() ? 'week_total') and (public.landing_pulse() ? 'rank_one') as "첫 화면 숫자 anon 호출(t)";
select public.landing_pulse()::text not like '%photo%' as "첫 화면에 사진 없음(t)";
reset role;

\echo '== 52. 안 쓰는 손님 계정 정리 (2026-12-19: 인증 없이 3일)'
reset role;
insert into auth.users (id, email) values
  (md5('g_old')::uuid, 'g1@users.haenya.app'), (md5('g_new')::uuid, 'g2@users.haenya.app'),
  (md5('g_pin')::uuid, 'g3@users.haenya.app'), (md5('g_toss')::uuid, 't9@toss.haenya.app'),
  (md5('g_bak')::uuid, 'backup@system.haenya.app'), (md5('g_named')::uuid, 'g4@users.haenya.app')
on conflict do nothing;
update profiles set given_name = null, family_name = null, nickname = '친구', created_at = now() - interval '4 days'
  where id in (md5('g_old')::uuid, md5('g_pin')::uuid, md5('g_toss')::uuid, md5('g_bak')::uuid);
update profiles set given_name = '름', family_name = '이', nickname = '이름', created_at = now() - interval '4 days' where id = md5('g_named')::uuid;
update profiles set given_name = null, family_name = null, nickname = '친구' where id = md5('g_new')::uuid;
insert into user_pins (user_id, pin_hash) values (md5('g_pin')::uuid, 'x') on conflict do nothing;
insert into backup_users (user_id) values (md5('g_bak')::uuid) on conflict do nothing;
select string_agg(user_id::text, ',') = md5('g_old')::uuid::text as "지울 대상은 3일 넘은 이름 없는 웹 손님 하나(t)" from idle_guests()
  where user_id in (md5('g_old')::uuid, md5('g_new')::uuid, md5('g_pin')::uuid, md5('g_toss')::uuid, md5('g_bak')::uuid, md5('g_named')::uuid);
set role authenticated; select set_config('request.jwt.claim.sub', md5('g_named'), false);
select pg_temp.try($$select cleanup_idle_guests()$$) as "일반 계정은 못 부름(ERR NOT_ALLOWED)";
select pg_temp.try($$select * from idle_guests()$$) as "목록도 못 봄(ERR permission)";
select set_config('request.jwt.claim.sub', md5('g_bak'), false);
select cleanup_idle_guests() >= 1 as "백업 계정은 지움(t)";
reset role;
select not exists (select 1 from auth.users where id = md5('g_old')::uuid) as "3일 지난 손님 지워짐(t)",
       (select count(*) from auth.users where id in (md5('g_new')::uuid, md5('g_pin')::uuid, md5('g_toss')::uuid, md5('g_bak')::uuid, md5('g_named')::uuid)) as "나머지 그대로(5)";
