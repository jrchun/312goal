-- =====================================================================
-- 했냐 DB 스키마 (STAGE 2)
-- Supabase 대시보드 → SQL Editor → New query 에 전체를 붙여넣고 Run.
-- 여러 번 실행해도 안전하도록 if not exists / or replace 를 썼다.
--
-- 규칙
--  · 시간대는 Asia/Seoul, 하루 기준은 새벽 3시 (03:00 이전은 전날).
--  · 한 주는 월요일 시작. 주 판정도 인정 날짜(check_date) 기준이라
--    월요일 00:00~02:59 인증은 지난주 일요일로 들어간다.
--  · 비즈니스 규칙(하루 1회, 날짜 판정, 찌르기 제한)은
--    전부 이 파일의 함수·제약·RLS에 있다. 앱은 함수만 부른다.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. 날짜 도우미
-- ---------------------------------------------------------------------

-- 시각 → 인정 날짜 (한국 시간, 새벽 3시 이전은 전날)
create or replace function public.to_check_date(ts timestamptz)
returns date language sql immutable as $$
  select ((ts at time zone 'Asia/Seoul') - interval '3 hours')::date
$$;

-- 지금의 인정 날짜
create or replace function public.haenya_today()
returns date language sql stable as $$
  select public.to_check_date(now())
$$;

-- 날짜가 속한 주의 월요일
create or replace function public.week_start(d date)
returns date language sql immutable as $$
  select (d - (extract(isodow from d)::int - 1))
$$;

-- ---------------------------------------------------------------------
-- 2. 테이블
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  nickname        text not null check (char_length(nickname) between 1 and 20),
  avatar_url      text,
  terms_agreed_at timestamptz,          -- 약관·개인정보 동의 시각 (null이면 동의 화면)
  created_at      timestamptz not null default now()
);

-- 성·이름 따로 (화면·찌르기에서는 이름만 쓴다). nickname = 성+이름 전체
alter table public.profiles add column if not exists family_name text check (char_length(family_name) between 1 and 5);
alter table public.profiles add column if not exists given_name  text check (char_length(given_name) between 1 and 10);
-- 그룹장(또는 운영자)이 미리 만들어 둔 멤버 자리. 숫자 4자리를 아직 안 정했으면 초대 링크에서 "나 맞다"로 처음 들어올 수 있다.
-- 앱에서 직접 못 바꾼다(아래 컬럼 권한에 없음). set_my_pin 하면 false가 된다.
alter table public.profiles add column if not exists is_placeholder boolean not null default false;
-- 모찌 캐릭터 꾸미기 (사용자 확정 2026-12-03): {"b1":"#RRGGBB","b2":"#RRGGBB","grad":"belly|v|d|top","band":"#RRGGBB"}. null이면 기본 모찌
alter table public.profiles add column if not exists mochi jsonb;
alter table public.profiles drop constraint if exists profiles_mochi_check;
alter table public.profiles add constraint profiles_mochi_check
  check (mochi is null or (jsonb_typeof(mochi) = 'object' and length(mochi::text) <= 200));
-- 내 사진 나만 보기 (사용자 결정 2026-12-15): 켜면 지금까지·앞으로 올린 내 사진을 그룹에 안 보여 준다(캐릭터만).
-- 인증마다 고른 photo_public은 그대로 두고 함께 본다 → 끄면 한 장씩 고른 대로 돌아간다
alter table public.profiles add column if not exists photos_private boolean not null default false;
-- 그 사람이 "내 사진 나만 보기"를 켰나 (남의 profiles 행을 못 읽어도 되게 security definer)
create or replace function public.photos_private(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select photos_private from public.profiles where id = p_user), false)
$$;

-- 기기 등록 로그인의 "되찾기" 숫자 4자리. 암호화(bcrypt)해서 저장, 앱에서 직접 읽거나 쓸 수 없다(함수로만)
create table if not exists public.user_pins (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  pin_hash     text not null,
  is_temp      boolean not null default false,   -- 그룹장이 초기화한 임시 숫자면 true → 들어오면 새 숫자로 바꾸게 함
  failed_count int not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);
-- 하루 틀린 횟수 (2026-12-12): 15분 잠금만으로는 며칠이면 4자리를 다 넣어 볼 수 있다 → 하루 15번 틀리면 그날은 잠금
alter table public.user_pins add column if not exists day_fails int not null default 0;
alter table public.user_pins add column if not exists day_since timestamptz;

-- 안 쓰는 것 정리 (사용자 결정 2026-12-12): 1회용 이어가기 열쇠, 이모지 반응, 앱 단계 푸시 자리, 카카오 연결 해제 함수
drop function if exists public.create_transfer_token(int);
drop function if exists public.redeem_transfer_token(text);
drop function if exists public.kakao_unlink_target(text);
drop table if exists public.transfer_tokens;
drop table if exists public.reactions;
drop table if exists public.push_tokens;

-- 웹 계정 → 토스로 옮기기 (사용자 결정 2026-12-06). 토스 식별키로 만든 가짜 이메일(t…@toss.haenya.app)이 이 표에 있으면
-- 토스 자동 로그인(/api/toss-login)이 토스 계정 대신 이어 붙인 웹 계정으로 로그인시킨다. 웹 계정은 그대로라 웹에서도 계속 된다.
create table if not exists public.toss_links (
  toss_email text primary key check (toss_email like '%@toss.haenya.app'),
  user_id    uuid not null unique references public.profiles (id) on delete cascade,
  linked_at  timestamptz not null default now()
);
-- 옮기기 코드(8자리, 10분, 한 번만). 웹에서 만들고 토스에서 쓴다. 해시만 저장
create table if not exists public.toss_move_codes (
  code_hash  text primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null,
  used_at    timestamptz
);

-- 지난 시즌 결과 (예: 기존 312goal 사이트의 2026 "150 Challenge" 기록). 날짜별 기록 없이 시즌 합계만.
-- group_id·user_id는 나중에 이어 붙인다(비어 있으면 아무도 못 봄).
create table if not exists public.season_results (
  id           serial primary key,
  year         int  not null,
  display_name text not null,
  count        int  not null check (count >= 0),
  goal         int  not null check (goal > 0),
  source       text not null,               -- 예: '312goal'
  group_id     uuid,
  user_id      uuid,
  imported_at  timestamptz not null default now(),
  unique (year, source, display_name)
);

create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 20),
  invite_code text not null unique,
  weekly_goal int  not null default 3   check (weekly_goal between 1 and 7),
  season_goal int  not null default 150 check (season_goal between 1 and 366),
  category    text not null default 'workout',
  owner_id    uuid not null references public.profiles (id),
  created_at  timestamptz not null default now()
);

-- 주간 목표 없음(null) = "연간 목표만" 그룹: 순위는 각자 올해 목표 대비 %, 52주 칸은 운동한 주 (사용자 결정 2026-11-10, 312_2026)
alter table public.groups alter column weekly_goal drop not null;

do $$ begin
  alter table public.season_results add constraint season_results_group_fk foreign key (group_id) references public.groups (id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists public.group_members (
  group_id    uuid not null references public.groups (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  season_goal int  not null default 150 check (season_goal between 1 and 366),
  role        text not null default 'member' check (role in ('owner', 'member')),
  joined_at   timestamptz not null default now(),
  primary key (group_id, user_id)
);
-- MVP: 한 사람은 한 그룹만. (2분기 "여러 그룹 동시 참여" 때 이 인덱스를 지운다)
create unique index if not exists group_members_one_group_per_user
  on public.group_members (user_id);

create table if not exists public.seasons (
  id        serial primary key,
  year      int  not null unique,
  starts_on date not null,
  ends_on   date not null
);
insert into public.seasons (year, starts_on, ends_on) values
  (2026, '2026-01-01', '2026-12-31'),
  (2027, '2027-01-01', '2027-12-31')
on conflict (year) do nothing;

create table if not exists public.checkins (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  check_date    date not null,               -- 인정 날짜
  photo_path    text not null,               -- storage: checkins/{group_id}/{user_id}/{uuid}.jpg
  taken_at      timestamptz,                 -- 사진 촬영 시각 (EXIF). 없으면 null
  date_verified boolean not null,            -- false면 "날짜 미확인"
  counted       boolean not null,            -- 횟수 인정 여부 (같은 날 두 번째부터 false)
  created_at    timestamptz not null default now()
);
-- 사진만 지우고 횟수는 남긴 인증 (사용자 결정 2026-11-11: 지울 때 "횟수도 뺄까?"에 아니라고 하면). 사진 목록에서 빠진다
alter table public.checkins add column if not exists photo_removed boolean not null default false;
-- 모찌 캐릭터 인증 (사용자 확정 2026-12-03): 오늘 한 운동(인증마다 고름. 예전 인증은 null)과
-- 사진 공개 여부(false = 그룹엔 캐릭터만, 사진은 나만). 예전 인증은 지금처럼 공개(true)
alter table public.checkins add column if not exists exercise text check (exercise in ('strength', 'run', 'yoga', 'home'));
alter table public.checkins add column if not exists photo_public boolean not null default true;
create index if not exists checkins_photo_path on public.checkins (photo_path);
-- 같은 사람·같은 그룹·같은 날 인정은 1건만 (동시에 두 번 눌러도 막힘)
create unique index if not exists checkins_one_counted_per_day
  on public.checkins (group_id, user_id, check_date) where counted;
create index if not exists checkins_group_date on public.checkins (group_id, check_date);

create table if not exists public.nudges (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  nudge_date date not null default public.haenya_today(),
  created_at timestamptz not null default now(),
  check (from_user <> to_user),
  unique (from_user, to_user, nudge_date)   -- 같은 사람에게 하루 1회
);
create index if not exists nudges_group_date on public.nudges (group_id, nudge_date);

-- 다 같이 찌르기("얘들아 했냐?"): 단톡방용. 한 사람이 그룹마다 하루 1회. 사람별 찌르기와 따로 센다.
create table if not exists public.group_nudges (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  from_user  uuid not null references public.profiles (id) on delete cascade,
  nudge_date date not null default public.haenya_today(),
  created_at timestamptz not null default now(),
  unique (group_id, from_user, nudge_date)
);

-- 첫 로그인 때 profiles 행을 자동으로 만든다 (카카오 닉네임·프로필 사진).
-- 약관 동의 전이라 terms_agreed_at 은 비워둔다 → 앱이 동의 화면을 보여준다.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname, avatar_url, family_name, given_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
                  nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
                  nullif(trim(new.raw_user_meta_data ->> 'nickname'), ''),
                  nullif(trim(new.raw_user_meta_data ->> 'preferred_username'), ''),
                  '친구'), 20),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    left(nullif(trim(new.raw_user_meta_data ->> 'family_name'), ''), 5),
    left(nullif(trim(new.raw_user_meta_data ->> 'given_name'), ''), 10)
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2-1. 그룹 소식 (사용자 결정 2026-11-10)
-- ---------------------------------------------------------------------
-- 그룹에서 일어난 일을 한 줄씩 남긴다: 재미(인증·찌르기·기록 달성·순위 역전·무소식) + 감시(숫자 초기화·목표 변경·인증 삭제 등).
-- 기록은 아래 함수·트리거 안에서 DB가 직접 남긴다(앱이 건너뛸 수 없음). 아무도 고치거나 지울 수 없다(그룹장도).
-- 이름은 그때 이름을 data에 같이 적어 둔다(나중에 이름을 바꾸거나 나가도 읽을 수 있게). 문장은 앱(src/lib/feed.ts)이 만든다.
create table if not exists public.group_events (
  id         bigint generated always as identity primary key,
  group_id   uuid not null references public.groups (id) on delete cascade,
  kind       text not null,
  actor      uuid,            -- 한 사람 (없을 수 있음: 무소식 등)
  target     uuid,            -- 당한 사람
  data       jsonb not null default '{}',
  dedupe     text,            -- 같은 일을 두 번 적지 않게 (무소식 등)
  created_at timestamptz not null default now()
);
create index if not exists group_events_feed on public.group_events (group_id, created_at desc, id desc);
create unique index if not exists group_events_dedupe on public.group_events (group_id, dedupe) where dedupe is not null;

create or replace function public.log_event(
  p_group uuid, p_kind text, p_actor uuid, p_target uuid,
  p_data jsonb default '{}', p_dedupe text default null, p_at timestamptz default now()
) returns void language plpgsql security definer set search_path = public as $$
begin
  -- 그룹이 지워지는 중이면(멤버·인증이 함께 지워질 때) 적지 않는다
  if not exists (select 1 from public.groups where id = p_group) then return; end if;
  insert into public.group_events (group_id, kind, actor, target, data, dedupe, created_at)
  values (p_group, p_kind, p_actor, p_target,
          coalesce(p_data, '{}') || jsonb_strip_nulls(jsonb_build_object(
            'actor_name',  (select coalesce(given_name, nickname) from public.profiles where id = p_actor),
            'target_name', (select coalesce(given_name, nickname) from public.profiles where id = p_target))),
          p_dedupe, p_at)
  on conflict (group_id, dedupe) where dedupe is not null do nothing;
end $$;

-- ---------------------------------------------------------------------
-- 3. 권한 도우미 (RLS 안에서 쓰므로 security definer)
-- ---------------------------------------------------------------------

create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members where group_id = gid and user_id = auth.uid()
  )
$$;

create or replace function public.shares_group(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  )
$$;

-- storage 경로 "{group_id}/{user_id}/파일" 의 첫 폴더를 안전하게 uuid로 (형식이 틀리면 null)
create or replace function public.path_group_id(path text)
returns uuid language plpgsql immutable as $$
begin
  return split_part(path, '/', 1)::uuid;
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------------
-- 4. 인원 제한 없음 (사용자 결정 2026-12-03: 12명 제한을 풀었다. 토스판에서 모두 한 그룹)
-- ---------------------------------------------------------------------

drop trigger if exists group_capacity on public.group_members;
drop function if exists public.enforce_group_capacity();

-- ---------------------------------------------------------------------
-- 5. RLS
-- ---------------------------------------------------------------------

alter table public.profiles      enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.seasons       enable row level security;
alter table public.checkins      enable row level security;
alter table public.nudges        enable row level security;
alter table public.group_nudges  enable row level security;  -- 정책 없음 = 함수로만
alter table public.user_pins     enable row level security;  -- 정책 없음 = 앱에서 직접 접근 불가
alter table public.toss_links      enable row level security; -- 정책 없음 = 함수로만
alter table public.toss_move_codes enable row level security; -- 정책 없음 = 함수로만
alter table public.season_results  enable row level security;

-- 수정 가능한 컬럼을 좁힌다 (예: 본인 role, 그룹 invite_code는 못 바꿈)
revoke insert, update, delete on public.profiles, public.groups, public.group_members,
  public.seasons, public.checkins, public.nudges
  from anon, authenticated;
revoke all on public.user_pins from anon, authenticated;
revoke all on public.toss_links, public.toss_move_codes from anon, authenticated;
revoke insert, update, delete on public.season_results from anon, authenticated;
grant insert (id, nickname, avatar_url, terms_agreed_at, family_name, given_name) on public.profiles to authenticated;
grant update (nickname, avatar_url, terms_agreed_at, family_name, given_name, mochi, photos_private) on public.profiles to authenticated;
-- 목표는 모두 주 3회 · 올해 150(늦게 오면 남은 날만큼)으로 고정 (사용자 결정 2026-12-04) → 목표 칸은 앱이 못 바꾼다
grant update (name)                                      on public.groups to authenticated;
-- group_members 직접 삭제는 막는다: 나가기는 leave_group()으로만 (그룹장 넘기기·내 인증 정리가 빠지지 않게)
revoke delete on public.group_members from authenticated;
grant delete                                             on public.checkins to authenticated;

-- profiles: 본인 + 같은 그룹 멤버 조회, 본인만 생성·수정
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group(id));
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- groups: 멤버 조회, 그룹장 수정. 생성은 create_group() 함수로만
drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups for select to authenticated
  using (public.is_group_member(id));
drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- group_members: 같은 그룹 조회, 본인 행만 수정(연간 목표)·삭제(나가기). 합류는 join_group()으로만
drop policy if exists members_select on public.group_members;
create policy members_select on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
drop policy if exists members_update on public.group_members;
create policy members_update on public.group_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists members_delete on public.group_members;
create policy members_delete on public.group_members for delete to authenticated
  using (user_id = auth.uid());

-- seasons: 누구나 조회
drop policy if exists seasons_select on public.seasons;
create policy seasons_select on public.seasons for select to anon, authenticated using (true);

-- checkins: 같은 그룹 조회, 본인만 삭제. 생성은 submit_checkin()으로만
drop policy if exists checkins_select on public.checkins;
create policy checkins_select on public.checkins for select to authenticated
  using (public.is_group_member(group_id));
drop policy if exists checkins_delete on public.checkins;
create policy checkins_delete on public.checkins for delete to authenticated
  using (user_id = auth.uid());

-- nudges: 같은 그룹 조회. 생성은 send_nudge()로만
drop policy if exists nudges_select on public.nudges;
create policy nudges_select on public.nudges for select to authenticated
  using (public.is_group_member(group_id));

-- group_nudges: 같은 그룹 조회(횟수 집계용). 생성은 send_group_nudge()로만
drop policy if exists group_nudges_select on public.group_nudges;
create policy group_nudges_select on public.group_nudges for select to authenticated
  using (public.is_group_member(group_id));
revoke insert, update, delete on public.group_nudges from anon, authenticated;

-- group_events(소식): 같은 그룹 조회만. 쓰기는 DB 함수·트리거로만
alter table public.group_events enable row level security;
drop policy if exists group_events_select on public.group_events;
create policy group_events_select on public.group_events for select to authenticated
  using (public.is_group_member(group_id));
revoke insert, update, delete on public.group_events from anon, authenticated;

-- season_results: 이어 붙인 그룹의 멤버만 조회
drop policy if exists season_results_select on public.season_results;
create policy season_results_select on public.season_results for select to authenticated
  using (group_id is not null and public.is_group_member(group_id));

-- ---------------------------------------------------------------------
-- 6. 그룹 만들기 · 초대 미리보기 · 합류
-- ---------------------------------------------------------------------

-- 올해 기본 목표: 150을 오늘부터 연말까지 남은 날만큼 줄여 10 단위로 (최소 10). 화면 suggestSeasonGoal과 같은 계산
create or replace function public.default_season_goal(p_today date default public.haenya_today())
returns int language sql immutable as $$
  select greatest(10, (round(150.0 * ((date_trunc('year', p_today) + interval '1 year')::date - p_today)
                     / ((date_trunc('year', p_today) + interval '1 year')::date - date_trunc('year', p_today)::date)
                     / 10) * 10)::int)
$$;

-- 그해 목표 (2026-12-12): 저장된 season_goal은 '들어온 해'의 목표(늦게 오면 남은 날만큼).
-- 다음 해부터는 1년이 통째로 남으니 기본 목표(150). 12월에 들어온 사람이 이듬해에도 10회로 남던 문제.
-- 화면 쪽 같은 규칙: src/lib/dates.ts seasonGoalNow
create or replace function public.season_goal_for(p_goal int, p_joined timestamptz, p_today date default public.haenya_today())
returns int language sql stable as $$
  select case when extract(year from public.to_check_date(p_joined)) < extract(year from p_today)
              then public.default_season_goal(date_trunc('year', p_today)::date)
              else p_goal end
$$;

-- 그룹 만들기: 그룹 생성 + 만든 사람을 그룹장으로 합류. 초대 코드 반환
-- 목표는 고정(주 3회 · 올해 150, 사용자 결정 2026-12-04): p_weekly_goal·p_season_goal은 예전 앱 호환용으로 받기만 한다
create or replace function public.create_group(
  p_name text, p_weekly_goal int default 3, p_season_goal int default 150
) returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  g public.groups;
  code text;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if exists (select 1 from public.group_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_GROUP';
  end if;
  loop
    -- 헷갈리는 글자(0 O 1 I L)를 뺀 8자리
    select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
      into code from generate_series(1, 8);
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;

  insert into public.groups (name, invite_code, weekly_goal, season_goal, owner_id)
  values (p_name, code, 3, 150, auth.uid())
  returning * into g;

  insert into public.group_members (group_id, user_id, season_goal, role)
  values (g.id, auth.uid(), public.default_season_goal(), 'owner');
  return g;
end $$;

-- 초대장 (사용자 결정 2026-12-04): 새 멤버는 3일짜리 초대장 링크로만 들어온다.
-- 그룹의 고정 코드(groups.invite_code)는 이미 멤버인 사람용(찌르기·인증 카드 링크로 홈 가기, 웹 되찾기)으로만 남는다.
-- 초대장은 단톡방에 한 번 올리면 3일 동안 여러 명이 쓸 수 있다(1회용은 단톡방 초대가 안 돼서). 막는 기능은 두지 않는다.
create table if not exists public.invites (
  token      text primary key,            -- 10자리 (그룹 코드 8자리와 겹치지 않게)
  group_id   uuid not null references public.groups (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '3 days'
);
create index if not exists invites_group on public.invites (group_id);
alter table public.invites enable row level security; -- 정책 없음 = 앱이 직접 못 읽는다(함수로만)

-- 링크 값 → 그룹. kind: invite(유효한 초대장) / expired(기한 지난 초대장) / group(그룹 고정 코드: 새 합류 불가)
create or replace function public.resolve_invite(p_code text)
returns table (group_id uuid, kind text)
language sql stable security definer set search_path = public as $$
  select x.group_id, x.kind from (
    select i.group_id, case when i.expires_at > now() then 'invite' else 'expired' end as kind, 1 as o
      from public.invites i where i.token = upper(trim(p_code))
    union all
    select g.id, 'group', 2 from public.groups g where g.invite_code = upper(trim(p_code))
  ) x order by x.o limit 1
$$;

-- 초대장 만들기 (멤버 누구나). 10분 안에 또 누르면 방금 만든 걸 다시 준다(마구 쌓이지 않게)
create or replace function public.create_invite(p_group_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  t text;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if not public.is_group_member(p_group_id) then raise exception 'NOT_A_MEMBER'; end if;
  select token into t from public.invites
   where group_id = p_group_id and created_by = auth.uid() and created_at > now() - interval '10 minutes'
   order by created_at desc limit 1;
  if t is not null then return t; end if;
  loop
    select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
      into t from generate_series(1, 10);
    exit when not exists (select 1 from public.invites where token = t);
  end loop;
  insert into public.invites (token, group_id, created_by) values (t, p_group_id, auth.uid());
  return t;
end $$;

-- 초대 랜딩용 미리보기: 로그인 전에도 볼 수 있음 (그룹명·인원·이번 주 합계만)
-- (돌려주는 칸이 바뀌어서 지우고 다시 만든다)
drop function if exists public.get_invite_preview(text);
create or replace function public.get_invite_preview(p_code text)
returns table (group_name text, owner_nickname text, member_count int, weekly_goal int,
               week_total int, week_target int, season_year int, is_full boolean,
               group_id uuid, invite_state text)
language sql stable security definer set search_path = public as $$
  select g.name,
         -- 화면에는 이름만 (성+이름 전체는 비로그인에게 보이지 않게, 2026-12-03)
         (select coalesce(nullif(p.given_name, ''), p.nickname) from public.profiles p where p.id = g.owner_id),
         m.cnt,
         g.weekly_goal,
         (select count(*)::int from public.checkins c
           where c.group_id = g.id and c.counted
             and c.check_date >= public.week_start(public.haenya_today())),
         g.weekly_goal * m.cnt,
         extract(year from public.haenya_today())::int,
         false,  -- 인원 제한 없음 (2026-12-03). 앱 호환용으로 칸은 남긴다
         g.id,
         r.kind  -- invite / expired / group (위 resolve_invite)
  from public.resolve_invite(p_code) r
  join public.groups g on g.id = r.group_id
  cross join lateral (select count(*)::int as cnt from public.group_members where group_id = g.id) m
$$;

-- 합류: 초대 코드로. 이미 그 그룹이면 그대로 성공(링크 다시 눌러도 괜찮게)
create or replace function public.join_group(p_code text)
returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  g public.groups;
  gid uuid;
  how text;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  select r.group_id, r.kind into gid, how from public.resolve_invite(p_code) r;
  select * into g from public.groups where id = gid;
  if not found then raise exception 'INVALID_CODE'; end if;
  if exists (select 1 from public.group_members where group_id = g.id and user_id = auth.uid()) then
    return g;
  end if;
  -- 새 멤버는 유효한 초대장으로만 (2026-12-04)
  if how = 'expired' then raise exception 'INVITE_EXPIRED'; end if;
  if how <> 'invite' then raise exception 'INVITE_NEEDED'; end if;
  if exists (select 1 from public.group_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_GROUP';
  end if;
  insert into public.group_members (group_id, user_id, season_goal)
  values (g.id, auth.uid(), public.default_season_goal());
  perform public.log_event(g.id, 'join', auth.uid(), null);
  return g;
end $$;

-- ---------------------------------------------------------------------
-- 7. 인증 제출
-- ---------------------------------------------------------------------
-- 앱 순서: 사진 촬영시각 읽기 → 압축 → storage 업로드 → submit_checkin 호출.
-- 거절(PHOTO_NOT_TODAY)되면 앱이 올린 사진을 지운다.
-- 반환: 인정 날짜, 인정 여부, 날짜 확인 여부, 이번 주 n/목표, 시즌 누적

-- (돌려주는 칸이 늘면 지우고 다시 만든다 — bonus: 연말 2+1 이벤트, start_date: 내 시작일 2026-12-03)
drop function if exists public.submit_checkin(uuid, text, timestamptz);
drop function if exists public.submit_checkin(uuid, text, timestamptz, text, boolean);
-- p_exercise: 오늘 한 운동(모찌 그림), p_photo_public: false면 사진은 나만 보고 그룹엔 캐릭터만 (2026-12-03)
create or replace function public.submit_checkin(
  p_group_id uuid, p_photo_path text, p_taken_at timestamptz default null,
  p_exercise text default null, p_photo_public boolean default true
) returns table (checkin_id uuid, check_date date, counted boolean, date_verified boolean,
                 week_count int, weekly_goal int, season_count int, season_goal int, bonus boolean,
                 start_date date)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  d date := public.haenya_today();
  verified boolean := p_taken_at is not null;
  is_counted boolean;
  new_id uuid;
  v_before jsonb;       -- 인증 전 순위 {user_id: rank}
  v_passed text[];      -- 이번 인증으로 제친 사람들
  v_rank int;
  v_season int;
  v_goal int;
  v_week int;
  v_weekly int;
  v_nudged timestamptz; -- 오늘 나를 찌른 가장 최근 시각
  v_bonus boolean := false; -- 연말 2+1 이벤트: 이 인증이 연속 짝수째 날이라 +1 더 받았는지
begin
  if uid is null then raise exception 'NOT_LOGGED_IN'; end if;
  if not public.is_group_member(p_group_id) then raise exception 'NOT_A_MEMBER'; end if;
  if p_photo_path not like p_group_id::text || '/' || uid::text || '/%' then
    raise exception 'BAD_PHOTO_PATH';
  end if;

  -- 촬영 시각이 있으면 인정 날짜와 같은 날이어야 한다
  if verified and public.to_check_date(p_taken_at) <> d then
    raise exception 'PHOTO_NOT_TODAY' using hint = '오늘 찍은 사진만 된다.';
  end if;
  if p_exercise is not null and p_exercise not in ('strength', 'run', 'yoga', 'home') then
    raise exception 'BAD_EXERCISE';
  end if;

  is_counted := not exists (
    select 1 from public.checkins c
    where c.group_id = p_group_id and c.user_id = uid and c.check_date = d and c.counted);

  if is_counted then
    select jsonb_object_agg(b.user_id, b.rank) into v_before from public.group_week_board(p_group_id) b;
  end if;

  begin
    insert into public.checkins (group_id, user_id, check_date, photo_path, taken_at, date_verified, counted, exercise, photo_public)
    values (p_group_id, uid, d, p_photo_path, p_taken_at, verified, is_counted, p_exercise, coalesce(p_photo_public, true))
    returning id into new_id;
  exception when unique_violation then
    -- 거의 동시에 두 번 올린 경우: 두 번째는 사진만 저장
    is_counted := false;
    insert into public.checkins (group_id, user_id, check_date, photo_path, taken_at, date_verified, counted, exercise, photo_public)
    values (p_group_id, uid, d, p_photo_path, p_taken_at, verified, false, p_exercise, coalesce(p_photo_public, true))
    returning id into new_id;
  end;

  -- 소식: 인정된 인증만 (같은 날 추가 사진은 적지 않는다)
  if is_counted then
    select b.season_count, b.season_goal, b.week_count, b.weekly_goal, b.rank
      into v_season, v_goal, v_week, v_weekly, v_rank
      from public.group_week_board(p_group_id) b where b.user_id = uid;
    v_bonus := exists (select 1 from public.event_bonus(p_group_id) e where e.checkin_id = new_id);
    select max(t) into v_nudged from (
      select max(n.created_at) as t from public.nudges n
        where n.group_id = p_group_id and n.to_user = uid and n.nudge_date = d
      union all
      select max(n.created_at) from public.group_nudges n
        where n.group_id = p_group_id and n.from_user <> uid and n.nudge_date = d) x;
    perform public.log_event(p_group_id, 'checkin', uid, null, jsonb_strip_nulls(jsonb_build_object(
      'season_count', v_season, 'season_goal', v_goal, 'week_count', v_week, 'weekly_goal', v_weekly,
      'verified', verified,
      'exercise', p_exercise,
      'bonus', case when v_bonus then true end,
      'after_nudge_min', (extract(epoch from now() - v_nudged) / 60)::int)));
    -- 기록 달성: 50회마다 / 올해 목표를 채운 순간. 2+1 보너스로 한 번에 2가 오를 수 있어서 "넘었는지"로 본다
    if v_season >= v_goal and v_season - (case when v_bonus then 2 else 1 end) < v_goal then
      perform public.log_event(p_group_id, 'goal_done', uid, null, jsonb_build_object('count', v_season));
    elsif v_season / 50 > (v_season - (case when v_bonus then 2 else 1 end)) / 50 then
      perform public.log_event(p_group_id, 'milestone', uid, null, jsonb_build_object('count', (v_season / 50) * 50));
    end if;
    -- 순위 역전: 인증 전엔 나보다 위였는데 지금은 아래인 사람들
    select array_agg(a.nickname order by a.rank) into v_passed
      from public.group_week_board(p_group_id) a
      where a.user_id <> uid
        and (v_before ->> a.user_id::text)::int < (v_before ->> uid::text)::int
        and a.rank > v_rank;
    if v_passed is not null then
      perform public.log_event(p_group_id, 'overtake', uid, null, jsonb_build_object('passed', to_jsonb(v_passed), 'rank', v_rank));
    end if;
  end if;

  return query
  select new_id, d, is_counted, verified,
         (select count(*)::int from public.checkins c
           where c.group_id = p_group_id and c.user_id = uid and c.counted
             and c.check_date >= public.week_start(d)),
         g.weekly_goal,
         (select count(*)::int from public.checkins c
           where c.group_id = p_group_id and c.user_id = uid and c.counted
             and extract(year from c.check_date) = extract(year from d))
         + coalesce((select sum(sr.count)::int from public.season_results sr
                      where sr.group_id = p_group_id and sr.user_id = uid
                        and sr.year = extract(year from d)), 0)
         + (select count(*)::int from public.event_bonus(p_group_id) e
             where e.user_id = uid and extract(year from e.check_date) = extract(year from d)),
         public.season_goal_for(gm.season_goal, gm.joined_at, d),
         v_bonus,
         case when exists (select 1 from public.season_results sr
                            where sr.group_id = p_group_id and sr.user_id = uid and sr.year = extract(year from d))
              then date_trunc('year', d)::date
              else greatest(date_trunc('year', d)::date, public.to_check_date(gm.joined_at))
         end
  from public.groups g
  join public.group_members gm on gm.group_id = g.id and gm.user_id = uid
  where g.id = p_group_id;
end $$;

-- ---------------------------------------------------------------------
-- 8. 찌르기
-- ---------------------------------------------------------------------
-- 같은 사람에게 하루 1회. 성공하면 재촉 카드에 넣을 정보를 돌려준다.

create or replace function public.send_nudge(p_group_id uuid, p_to_user uuid)
returns table (to_nickname text, week_count int, weekly_goal int, days_silent int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  d date := public.haenya_today();
begin
  if uid is null then raise exception 'NOT_LOGGED_IN'; end if;
  if p_to_user = uid then raise exception 'CANNOT_NUDGE_SELF'; end if;
  if not public.is_group_member(p_group_id) then raise exception 'NOT_A_MEMBER'; end if;
  if not exists (select 1 from public.group_members where group_id = p_group_id and user_id = p_to_user) then
    raise exception 'TARGET_NOT_IN_GROUP';
  end if;
  -- 오늘 내가 인증해야 찌를 수 있다 (사용자 결정 2026-11-10: "너는 했냐?")
  if not exists (select 1 from public.checkins c where c.group_id = p_group_id and c.user_id = uid
                 and c.check_date = d and c.counted) then
    raise exception 'CHECKIN_FIRST' using hint = '오늘 인증하면 찌를 수 있다.';
  end if;

  insert into public.nudges (group_id, from_user, to_user, nudge_date)
  values (p_group_id, uid, p_to_user, d)
  on conflict (from_user, to_user, nudge_date) do nothing;
  if not found then raise exception 'ALREADY_NUDGED' using hint = '오늘은 이미 찔렀다.'; end if;

  -- 소식: 누가 누구를 + 그 사람이 이번 주 몇 번째 찔렸는지
  perform public.log_event(p_group_id, 'nudge', uid, p_to_user, jsonb_build_object(
    'week_nudged', (select count(*) from public.nudges n
                    where n.group_id = p_group_id and n.to_user = p_to_user and n.nudge_date >= public.week_start(d))));

  return query
  select b.nickname, b.week_count, b.weekly_goal, b.days_silent
  from public.group_week_board(p_group_id) b
  where b.user_id = p_to_user;
end $$;

-- 다 같이 찌르기: 오늘 아직 안 한 멤버(나 빼고) 이름을 돌려준다
create or replace function public.send_group_nudge(p_group_id uuid)
returns table (nickname text, week_count int, weekly_goal int, days_silent int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  d date := public.haenya_today();
begin
  if uid is null then raise exception 'NOT_LOGGED_IN'; end if;
  if not public.is_group_member(p_group_id) then raise exception 'NOT_A_MEMBER'; end if;
  -- 오늘 내가 인증해야 찌를 수 있다 (사용자 결정 2026-11-10: "너는 했냐?")
  if not exists (select 1 from public.checkins c where c.group_id = p_group_id and c.user_id = uid
                 and c.check_date = d and c.counted) then
    raise exception 'CHECKIN_FIRST' using hint = '오늘 인증하면 찌를 수 있다.';
  end if;
  if not exists (
    select 1 from public.group_week_board(p_group_id) b
    where b.user_id <> uid and b.last_check_date is distinct from d
  ) then raise exception 'NOBODY_TO_NUDGE'; end if;

  insert into public.group_nudges (group_id, from_user, nudge_date)
  values (p_group_id, uid, d)
  on conflict (group_id, from_user, nudge_date) do nothing;
  if not found then raise exception 'ALREADY_NUDGED' using hint = '오늘은 이미 찔렀다.'; end if;

  perform public.log_event(p_group_id, 'nudge_all', uid, null, jsonb_build_object(
    'count', (select count(*) from public.group_week_board(p_group_id) b
              where b.user_id <> uid and b.last_check_date is distinct from d)));

  return query
  select b.nickname, b.week_count, b.weekly_goal, b.days_silent
  from public.group_week_board(p_group_id) b
  where b.user_id <> uid and b.last_check_date is distinct from d
  order by b.week_count, b.nickname;
end $$;

-- 오늘 내가 이미 찌른 사람들 + 다 같이 찌르기 했는지 (찌르기 창에서 "찔렀다" 표시용)
create or replace function public.my_nudges_today(p_group_id uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'to', coalesce((select jsonb_agg(n.to_user) from public.nudges n
                    where n.group_id = p_group_id and n.from_user = auth.uid() and n.nudge_date = public.haenya_today()), '[]'::jsonb),
    'all', exists (select 1 from public.group_nudges g
                   where g.group_id = p_group_id and g.from_user = auth.uid() and g.nudge_date = public.haenya_today())
  )
$$;

-- ---------------------------------------------------------------------
-- 9. 집계 (화면용)
-- ---------------------------------------------------------------------
-- 아래 함수는 security invoker 라서 RLS가 그대로 적용된다(다른 그룹은 빈 결과).

-- 주별 달성 표: 멤버 × 주 (그룹 가입 주부터)
create or replace function public.member_weeks(p_group_id uuid, p_from date, p_to date)
returns table (user_id uuid, week date, cnt int, achieved boolean)
language sql stable as $$
  select m.user_id, w.week::date,
         count(c.id)::int,
         -- 연간 목표만인 그룹은 그 주에 한 번이라도 했으면 채운 주
         count(c.id) >= coalesce(g.weekly_goal, 1)
  from public.group_members m
  join public.groups g on g.id = m.group_id
  cross join generate_series(public.week_start(p_from), public.week_start(p_to), interval '7 days') w(week)
  left join public.checkins c
    on c.group_id = m.group_id and c.user_id = m.user_id and c.counted
   and c.check_date >= w.week::date and c.check_date < w.week::date + 7
  where m.group_id = p_group_id
  group by m.user_id, w.week, g.weekly_goal
$$;

-- 연말 2+1 이벤트 (사용자 결정 2026-12-01): 2026-12-01 ~ 12-31, 이틀 연속 인증하면 둘째 날 +1 (연속 2·4·6…일째).
--  · 올해 누적(season_count)에만 더한다. 이번 주 횟수·주간 달성·52주 칸은 실제 횟수 그대로.
--  · 이벤트 전 기록은 보지 않는다(12-01이 연속 첫날). 하루 기준은 원래대로 새벽 3시.
--  · 저장하지 않고 인증 기록에서 그때그때 센다 → 중간 인증을 지우면 저절로 다시 맞춰진다.
create or replace function public.event_bonus(p_group_id uuid)
returns table (checkin_id uuid, user_id uuid, check_date date)
language sql stable as $$
  with c as (
    select c.id, c.user_id, c.check_date,
           c.check_date - (row_number() over (partition by c.user_id order by c.check_date))::int as island
    from public.checkins c
    where c.group_id = p_group_id and c.counted
      and c.check_date between date '2026-12-01' and date '2026-12-31'
  ),
  r as (
    select c.*, row_number() over (partition by c.user_id, c.island order by c.check_date) as pos from c
  )
  select r.id, r.user_id, r.check_date from r where r.pos % 2 = 0
$$;

-- 홈·그룹 화면용 멤버 보드 (이번 주 기준)
--  streak_weeks: 연속 달성 주 수. 이번 주를 이미 달성했으면 이번 주부터, 아니면 지난주부터 거꾸로 센다.
--  rank_weeks:   랭킹 기준 = 최근 4주(4주 전 ~ 지난주, 끝난 주만) 중 주간 목표를 채운 주 수 (0~4).
--                연속이 아니어도 된다. 이번 주는 진행 중이라 넣지 않는다. 같으면 시즌 누적이 많은 쪽이 위.
--                (사용자 결정 2026-11-09: "연속 달성" 대신 이 방식, B안)
--  days_silent:  마지막 인정 인증 이후 지난 날 수 (인증이 없으면 가입일부터). 3 이상이면 찌르기 대상
-- start_date: 올해 "내 시작일"(사용자 결정 2026-12-03). 이전 기록(season_results)이 있으면 1월 1일,
--             아니면 1월 1일과 들어온 날 중 늦은 날. 늦게 시작한 사람의 연말 예상·앞섬/모자람을 이 날부터 계산한다.
drop function if exists public.group_week_board(uuid);
create or replace function public.group_week_board(p_group_id uuid)
returns table (user_id uuid, nickname text, avatar_url text, is_me boolean,
               week_count int, weekly_goal int, season_count int, season_goal int,
               last_check_date date, days_silent int, streak_weeks int, rank_weeks int, rank int,
               start_date date, rank_by text)
language sql stable as $$
  with today as (select public.haenya_today() as d),
  -- 순위 기준 (2026-12-04): 연간 목표만인 그룹 = 'season'(목표 대비 %),
  -- 그룹이 생긴 뒤 끝난 주가 4주가 안 되면 = 'week'(이번 주 횟수), 그 뒤 = 'recent4'(지난 4주 중 채운 주)
  mode as (
    select case when g.weekly_goal is null then 'season'
                when public.week_start(public.to_check_date(g.created_at)) > public.week_start(today.d) - 28 then 'week'
                else 'recent4' end as rank_by
    from public.groups g, today where g.id = p_group_id
  ),
  weeks as (
    select mw.* from today,
      public.member_weeks(p_group_id, (select d from today) - 7 * 60, (select d from today)) mw
  ),
  streak as (
    select s.user_id, count(*)::int as streak_weeks
    from (
      select w.user_id, w.week, w.achieved,
             -- 이번 주 미달성은 건너뛰고, 처음 미달성 주가 나오기 전까지 센다
             bool_and(w.achieved) over (partition by w.user_id order by w.week desc) as still
      from weeks w, today
      where not (w.week = public.week_start(today.d) and not w.achieved)
    ) s
    where s.still
    group by s.user_id
  ),
  recent4 as (
    select w.user_id, count(*) filter (where w.achieved)::int as recent4_weeks
    from weeks w, today
    where w.week >= public.week_start(today.d) - 28 and w.week < public.week_start(today.d)
    group by w.user_id
  ),
  bonus as (   -- 연말 2+1 이벤트 보너스 (올해 누적에만)
    select e.user_id, count(*)::int as n
    from public.event_bonus(p_group_id) e, today
    where extract(year from e.check_date) = extract(year from today.d)
    group by e.user_id
  ),
  base as (
    select m.user_id, coalesce(p.given_name, p.nickname) as nickname, p.avatar_url, m.user_id = auth.uid() as is_me,
           coalesce((select w.cnt from weeks w, today
                      where w.user_id = m.user_id and w.week = public.week_start(today.d)), 0) as week_count,
           g.weekly_goal,
           (select count(*)::int from public.checkins c, today
             where c.group_id = m.group_id and c.user_id = m.user_id and c.counted
               and extract(year from c.check_date) = extract(year from today.d))
           -- 이전 기록(예: 312goal 2026 누적)을 이어 붙였으면 더한다
           + coalesce((select sum(sr.count)::int from public.season_results sr, today
                        where sr.group_id = m.group_id and sr.user_id = m.user_id
                          and sr.year = extract(year from today.d)), 0)
           + coalesce((select bo.n from bonus bo where bo.user_id = m.user_id), 0) as season_count,
           public.season_goal_for(m.season_goal, m.joined_at, (select d from today)) as season_goal,
           (select max(c.check_date) from public.checkins c
             where c.group_id = m.group_id and c.user_id = m.user_id and c.counted) as last_check_date,
           public.to_check_date(m.joined_at) as joined_date,
           case when exists (select 1 from public.season_results sr, today
                              where sr.group_id = m.group_id and sr.user_id = m.user_id
                                and sr.year = extract(year from today.d))
                then date_trunc('year', (select d from today))::date
                else greatest(date_trunc('year', (select d from today))::date, public.to_check_date(m.joined_at))
           end as start_date,
           coalesce(s.streak_weeks, 0) as streak_weeks,
           coalesce(r.recent4_weeks, 0) as recent4_weeks
    from public.group_members m
    join public.groups g on g.id = m.group_id
    join public.profiles p on p.id = m.user_id
    left join streak s on s.user_id = m.user_id
    left join recent4 r on r.user_id = m.user_id
    where m.group_id = p_group_id
  )
  select b.user_id, b.nickname, b.avatar_url, b.is_me, b.week_count, b.weekly_goal,
         b.season_count, b.season_goal, b.last_check_date,
         ((select d from today) - coalesce(b.last_check_date, b.joined_date))::int as days_silent,
         b.streak_weeks,
         b.recent4_weeks as rank_weeks,
         rank() over (order by case when mo.rank_by = 'season' then b.season_count::numeric / b.season_goal end desc nulls last,
                               case when mo.rank_by = 'week' then b.week_count end desc nulls last,
                               b.recent4_weeks desc, b.season_count desc)::int as rank,
         b.start_date,
         mo.rank_by
  from base b, mode mo
  order by rank, b.nickname
$$;

-- 마이 화면: 시즌 누적, 연말 예측, 찌른·찔린 횟수
create or replace function public.my_stats(p_group_id uuid)
returns table (season_year int, season_count int, season_goal int, projected int,
               streak_weeks int, nudges_sent int, nudges_received int)
language sql stable as $$
  with t as (select public.haenya_today() as d),
  s as (select * from public.seasons, t where year = extract(year from t.d)),
  me as (select * from public.group_week_board(p_group_id) where is_me)
  select extract(year from t.d)::int,
         me.season_count,
         me.season_goal,
         -- 현재 속도로 연말까지: 누적 / 시작일부터 지난 날 × 시작일부터 연말까지 날 (내 시작일 기준, 2026-12-03)
         round(me.season_count::numeric
               / greatest(1, t.d - greatest(me.start_date, coalesce(s.starts_on, date_trunc('year', t.d)::date)) + 1)
               * (coalesce(s.ends_on, (date_trunc('year', t.d) + interval '1 year - 1 day')::date)
                  - greatest(me.start_date, coalesce(s.starts_on, date_trunc('year', t.d)::date)) + 1))::int,
         me.streak_weeks,
         (select count(*)::int from public.nudges n where n.group_id = p_group_id and n.from_user = auth.uid()
            and extract(year from n.nudge_date) = extract(year from t.d))
         + (select count(*)::int from public.group_nudges n where n.group_id = p_group_id and n.from_user = auth.uid()
            and extract(year from n.nudge_date) = extract(year from t.d)),   -- "얘들아"도 찌른 횟수
         (select count(*)::int from public.nudges n where n.group_id = p_group_id and n.to_user = auth.uid()
            and extract(year from n.nudge_date) = extract(year from t.d))
  from t cross join me left join s on true
$$;

-- 마이 화면 52주 칸: 내 주별 기록 (그 해 첫 월요일 ~ 이번 주)
create or replace function public.my_weeks(p_group_id uuid, p_year int default null)
returns table (week date, cnt int, achieved boolean, is_current boolean)
language sql stable as $$
  with t as (select public.haenya_today() as d,
                    coalesce(p_year, extract(year from public.haenya_today())::int) as y)
  select mw.week, mw.cnt, mw.achieved, mw.week = public.week_start(t.d)
  from t, public.member_weeks(
         p_group_id,
         make_date(t.y, 1, 1),
         least(t.d, make_date(t.y, 12, 31))) mw
  where mw.user_id = auth.uid() and extract(isoyear from mw.week) = t.y
  order by mw.week
$$;

-- 주간 결산 (월요일 홈·주간 결산 스토리 카드): 기본은 지난주
--  그 주가 끝나기 전에 들어온 멤버만 센다(2026-12-15): 이번 주에 만든 그룹은 멤버 0명 → 홈에 "지난주 0/3" 줄이 안 뜬다.
--  이번 주에 들어온 사람도 지난주 목표(주 3회 × 인원)에 넣지 않는다.
create or replace function public.group_week_summary(p_group_id uuid, p_week date default null)
returns table (week date, group_total int, group_target int, achieved_members int,
               member_count int, nudge_count int)
language sql stable as $$
  with w as (select coalesce(public.week_start(p_week), public.week_start(public.haenya_today()) - 7) as wk),
  mw as (select mw.* from w, public.member_weeks(p_group_id, w.wk, w.wk) mw
         join public.group_members m on m.group_id = p_group_id and m.user_id = mw.user_id
         where public.to_check_date(m.joined_at) < w.wk + 7)
  select w.wk,
         coalesce((select sum(cnt)::int from mw), 0),
         (select g.weekly_goal from public.groups g where g.id = p_group_id) * (select count(*)::int from mw),
         (select count(*)::int from mw where achieved),
         (select count(*)::int from mw),
         (select count(*)::int from public.nudges n
           where n.group_id = p_group_id and n.nudge_date >= w.wk and n.nudge_date < w.wk + 7)
         + (select count(*)::int from public.group_nudges n
           where n.group_id = p_group_id and n.nudge_date >= w.wk and n.nudge_date < w.wk + 7)
  from w
$$;

-- 탭 한 번에 필요한 데이터를 한 번의 요청으로 (요청을 줄여 탭 이동을 빠르게). security invoker → RLS 그대로
create or replace function public.group_tab(p_group_id uuid)
returns jsonb language sql stable as $$
  with wk as (select public.week_start(public.haenya_today()) as d),
  cs as (
    -- 사진을 숨긴 남의 인증은 사진 경로를 주지 않는다(화면은 모찌만). 저장소 권한도 따로 막혀 있다
    select c.id, c.user_id, c.check_date,
    -- photo_public = 실제로 그룹에 보이나(한 장씩 숨기기 + 내 사진 나만 보기)
           case when (c.photo_public and not public.photos_private(c.user_id)) or c.user_id = auth.uid() then c.photo_path end as photo_path,
           c.date_verified, c.counted, c.created_at, c.exercise, c.photo_public and not public.photos_private(c.user_id) as photo_public,
           c.id in (select e.checkin_id from public.event_bonus(p_group_id) e) as bonus   -- 연말 2+1 황금별
    from public.checkins c, wk
    where c.group_id = p_group_id and c.check_date >= wk.d and not c.photo_removed
  )
  select jsonb_build_object(
    'board', coalesce((select jsonb_agg(to_jsonb(b)) from public.group_week_board(p_group_id) b), '[]'::jsonb),
    'checkins', coalesce((select jsonb_agg(to_jsonb(cs) order by cs.created_at desc) from cs), '[]'::jsonb),
    -- 멤버별 모찌 꾸미기 {user_id: mochi}
    'mochi', coalesce((select jsonb_object_agg(m.user_id, p.mochi) from public.group_members m
                       join public.profiles p on p.id = m.user_id
                       where m.group_id = p_group_id and p.mochi is not null), '{}'::jsonb)
  )
$$;

create or replace function public.my_tab(p_group_id uuid)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'stats', (select to_jsonb(s) from public.my_stats(p_group_id) s limit 1),
    -- 연말 2+1 이벤트로 받은 보너스 합계 (사진을 지운 인증 것도 포함)
    'bonus', (select count(*)::int from public.event_bonus(p_group_id) e where e.user_id = auth.uid()),
    'weeks', coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from public.my_weeks(p_group_id) w), '[]'::jsonb),
    -- 내 잔디(사진 벽 + 도장, 2026-12-03): 올해 횟수가 인정된 날. 사진을 지운 날도 들어간다(화면은 빨간 도장)
    'days', coalesce((select jsonb_agg(distinct c.check_date order by c.check_date) from public.checkins c
                      where c.group_id = p_group_id and c.user_id = auth.uid() and c.counted
                        and c.check_date >= make_date(extract(year from public.haenya_today())::int, 1, 1)), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at desc) from (
        select id, user_id, check_date, photo_path, date_verified, counted, created_at, exercise, photo_public,
               photo_public and not public.photos_private(user_id) as shown,   -- 그룹에 실제로 보이나
               id in (select e.checkin_id from public.event_bonus(p_group_id) e) as bonus   -- 연말 2+1 황금별
        from public.checkins where group_id = p_group_id and user_id = auth.uid() and not photo_removed
        -- 내 사진은 전부 보여준다(사용자 결정). 화면은 작은 사진 + 화면 가까이 올 때만 받기라 많아도 가볍다
        order by created_at desc) c), '[]'::jsonb)
  )
$$;

-- 나의 1년 카드 (사용자 결정 2026-12-12): 그해 인정된 날 + 그날 사진(내 카드라 나만 보기 사진도 넣는다 — 내 영상과 같게. 지운 사진은 null),
-- 옛 기록(날짜 없음, season_results), 연말 2+1 보너스, 그해 목표. 그룹 멤버가 아니면 null. security invoker → RLS 그대로
create or replace function public.my_year(p_group_id uuid, p_year int default null)
returns jsonb language sql stable as $$
  with y as (select coalesce(p_year, extract(year from public.haenya_today())::int) as y),
  m as (select * from public.group_members where group_id = p_group_id and user_id = auth.uid()),
  mine as (
    select c.check_date, case when not c.photo_removed then c.photo_path end as photo
    from public.checkins c, y
    where c.group_id = p_group_id and c.user_id = auth.uid() and c.counted
      and c.check_date between make_date(y.y, 1, 1) and make_date(y.y, 12, 31)
  )
  select jsonb_build_object(
    'year', y.y,
    'days', coalesce((select jsonb_agg(jsonb_build_object('d', mine.check_date, 'photo', mine.photo) order by mine.check_date) from mine), '[]'::jsonb),
    'legacy', coalesce((select sum(sr.count)::int from public.season_results sr
                         where sr.group_id = p_group_id and sr.user_id = auth.uid() and sr.year = y.y), 0),
    'bonus', (select count(*)::int from public.event_bonus(p_group_id) e
               where e.user_id = auth.uid() and extract(year from e.check_date) = y.y),
    'goal', public.season_goal_for(m.season_goal, m.joined_at, make_date(y.y, 12, 31)),
    'joined', public.to_check_date(m.joined_at)
  )
  from y, m
$$;

-- 그룹 사진 영상 (시제품, 사용자 요청 2026-12-12): 그해 내가 볼 수 있는 그룹 사진 = 공개 사진 + 내 사진.
-- 숨긴 남의 사진은 안 나온다(사진은 나만 본다고 고른 사람). security invoker → RLS 그대로(같은 그룹 멤버만)
create or replace function public.group_year_photos(p_group_id uuid, p_year int default null)
returns table (user_id uuid, nickname text, check_date date, photo_path text, created_at timestamptz,
               counted boolean, date_verified boolean)
language sql stable as $$
  with y as (select coalesce(p_year, extract(year from public.haenya_today())::int) as y)
  select c.user_id, coalesce(p.given_name, p.nickname), c.check_date, c.photo_path, c.created_at, c.counted, c.date_verified
  from public.checkins c
  join public.profiles p on p.id = c.user_id
  cross join y
  where c.group_id = p_group_id and not c.photo_removed
    and ((c.photo_public and not public.photos_private(c.user_id)) or c.user_id = auth.uid())
    and c.check_date between make_date(y.y, 1, 1) and make_date(y.y, 12, 31)
  order by c.created_at
$$;

-- ---------------------------------------------------------------------
-- 9-1. 인증 삭제 · 그룹 나가기 · 회원 탈퇴 (STAGE 6)
-- ---------------------------------------------------------------------
-- 사진 파일은 SQL로 못 지운다(storage 보호 트리거) → 앱이 Storage API로 먼저 지우고 아래 함수를 부른다.

-- 인정된 인증을 지우면, 같은 날 사진만 저장된 인증 중 가장 먼저 올린 것을 인정으로 올린다
create or replace function public.promote_next_checkin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.counted then
    update public.checkins set counted = true
    where id = (select c.id from public.checkins c
                where c.group_id = old.group_id and c.user_id = old.user_id
                  and c.check_date = old.check_date and not c.counted
                order by c.created_at limit 1);
  end if;
  return old;
end $$;

drop trigger if exists checkin_promote_next on public.checkins;
create trigger checkin_promote_next after delete on public.checkins
  for each row execute function public.promote_next_checkin();

-- 한 사람을 그룹에서 빼기: 그룹장이면 다음으로 일찍 들어온 멤버에게 넘기고, 혼자면 그룹을 지운다 (내부용)
create or replace function public.release_membership(p_uid uuid, p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  next_owner uuid;
begin
  if exists (select 1 from public.groups where id = p_group and owner_id = p_uid) then
    select user_id into next_owner from public.group_members
    where group_id = p_group and user_id <> p_uid order by joined_at limit 1;
    if next_owner is null then
      delete from public.groups where id = p_group;   -- 마지막 멤버: 그룹째 삭제 (멤버·인증·찌르기 함께)
      return;
    end if;
    update public.groups set owner_id = next_owner where id = p_group;
    update public.group_members set role = 'owner' where group_id = p_group and user_id = next_owner;
    perform public.log_event(p_group, 'owner_change', p_uid, next_owner);
  end if;
  perform public.log_event(p_group, 'leave', p_uid, null);
  -- 나가면서 한꺼번에 지우는 인증은 "인증 삭제" 소식으로 적지 않는다
  perform set_config('haenya.bulk', '1', true);
  delete from public.checkins where group_id = p_group and user_id = p_uid;
  delete from public.group_members where group_id = p_group and user_id = p_uid;
end $$;

-- 인증 사진만 지우고 횟수는 남긴다 (사용자 결정 2026-11-11). 사진 파일은 앱이 먼저 Storage에서 지운다.
-- 횟수를 남긴 채 사진을 없애는 일이라 소식에 남긴다(감시용).
create or replace function public.remove_checkin_photo(p_checkin_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  c public.checkins;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  select * into c from public.checkins where id = p_checkin_id and user_id = auth.uid() and not photo_removed;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.checkins set photo_removed = true where id = c.id;
  if c.counted then
    perform public.log_event(c.group_id, 'photo_remove', c.user_id, null, jsonb_build_object('date', c.check_date));
  end if;
end $$;

-- 내 인증 사진을 그룹에 보여 주기/숨기기 (2026-12-03). 숨겨도 나는 계속 본다
create or replace function public.set_checkin_photo_public(p_checkin_id uuid, p_public boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  update public.checkins set photo_public = coalesce(p_public, false)
   where id = p_checkin_id and user_id = auth.uid();
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- 사진 파일을 남이 볼 수 있는지 (저장소 권한용): 그 사진의 인증이 공개이고 같은 그룹일 때. 작은 사진(_t.jpg)도 같은 규칙
create or replace function public.checkin_photo_visible(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.checkins c
    where c.photo_path = regexp_replace(p_name, '_t\.jpg$', '.jpg')
      and c.photo_public and not public.photos_private(c.user_id) and public.is_group_member(c.group_id))
$$;

-- 그룹 나가기: 내 인증 기록도 그 그룹에서 지운다
create or replace function public.leave_group(p_group_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if not public.is_group_member(p_group_id) then raise exception 'NOT_A_MEMBER'; end if;
  perform public.release_membership(auth.uid(), p_group_id);
end $$;

-- 계정 삭제 (내부용): 모든 그룹에서 빠진 뒤 auth 사용자 삭제 → 프로필·기록이 함께 지워진다
create or replace function public.delete_user_account(p_uid uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
declare
  g uuid;
begin
  for g in select group_id from public.group_members where user_id = p_uid loop
    perform public.release_membership(p_uid, g);
  end loop;
  delete from auth.users where id = p_uid;
end $$;

-- 회원 탈퇴 (본인)
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  perform public.delete_user_account(auth.uid());
end $$;

-- ---------------------------------------------------------------------
-- 9-2. 기기 등록 로그인: 이름 + 4자리로 되찾기
-- ---------------------------------------------------------------------
-- 계정 = 가짜 이메일(무작위@users.haenya.app) + 서버가 만든 긴 비밀번호. 사용자 눈엔 안 보인다.
-- 새 브라우저·홈 화면 아이콘·새 폰에서는 그룹 멤버 목록에서 이름을 고르고 4자리를 넣어 되찾는다.
-- 틀리면 5번마다 15분 잠금. 숫자는 bcrypt로 저장.

create or replace function public.set_my_pin(p_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if p_pin !~ '^[0-9]{4}$' then raise exception 'BAD_PIN'; end if;
  insert into public.user_pins (user_id, pin_hash, is_temp, failed_count, locked_until, updated_at)
  values (auth.uid(), crypt(p_pin, gen_salt('bf', 8)), false, 0, null, now())
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash, is_temp = false, failed_count = 0, locked_until = null, day_fails = 0, day_since = null, updated_at = now();
  update public.profiles set is_placeholder = false where id = auth.uid() and is_placeholder;
  if found then   -- 미리 만든 자리에 주인이 처음 들어왔다
    perform public.log_event(m.group_id, 'seat', auth.uid(), null)
      from public.group_members m where m.user_id = auth.uid();
  end if;
end $$;

create or replace function public.my_pin_status()
returns table (has_pin boolean, is_temp boolean)
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_pins where user_id = auth.uid()),
         coalesce((select is_temp from public.user_pins where user_id = auth.uid()), false)
$$;

-- 되찾기 화면의 멤버 목록 (초대 코드를 아는 사람만, 로그인 전에도)
-- toss: 토스 미니앱 계정(t…@toss.haenya.app, 숫자 없음) → 웹에서는 되찾을 수 없고 "토스" 표시만
-- claimable: 미리 만들어 둔 자리이고 숫자를 아직 안 정함 → "나 맞다"로 처음 들어온다(claim_account)
drop function if exists public.restore_candidates(text);
create or replace function public.restore_candidates(p_code text)
returns table (user_id uuid, family_name text, given_name text, display_name text, can_pin boolean, claimable boolean, toss boolean)
language sql stable security definer set search_path = public, auth as $$
  select m.user_id, p.family_name, p.given_name,
         coalesce(p.family_name || p.given_name, p.nickname),
         exists (select 1 from public.user_pins u where u.user_id = m.user_id)
           and exists (select 1 from auth.users a where a.id = m.user_id and a.email like '%@users.haenya.app'),
         p.is_placeholder
           and not exists (select 1 from public.user_pins u where u.user_id = m.user_id)
           and exists (select 1 from auth.users a where a.id = m.user_id and a.email like '%@users.haenya.app'),
         exists (select 1 from auth.users a where a.id = m.user_id and a.email like '%@toss.haenya.app')
  from public.groups g
  join public.group_members m on m.group_id = g.id
  join public.profiles p on p.id = m.user_id
  where g.id = (select r.group_id from public.resolve_invite(p_code) r)  -- 그룹 코드·초대장(기한 지나도) 둘 다
  order by m.joined_at
$$;

-- 초대 코드 없이 되찾기 (사용자 결정 2026-11-24: "너 누구?"에서 그룹 목록을 보고 고른다. 그룹 이름·인원이 누구에게나 보이는 것은 사용자가 감수)
-- 초대 코드는 돌려주지 않는다 → 목록에서는 이미 멤버인 사람의 되찾기만. 새 가입·미리 만든 자리 첫 입장은 초대 링크로만
-- 2026-12-12: 그룹 이름 앞 두 글자 이상을 쳐야 그 이름으로 시작하는 그룹만(최대 5개) 나온다.
-- 친구 공개를 앞두고 아무나 모든 그룹·멤버 이름을 훑어볼 수 없게(되찾는 사람은 자기 그룹 이름을 안다)
drop function if exists public.restore_groups();
create or replace function public.restore_groups(p_query text default null)
returns table (group_id uuid, name text, member_count int)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, count(m.user_id)::int
  from public.groups g join public.group_members m on m.group_id = g.id
  where char_length(btrim(coalesce(p_query, ''))) >= 2
    and left(lower(g.name), char_length(btrim(p_query))) = lower(btrim(p_query))
  group by g.id, g.name
  -- 토스 계정만 있는 그룹은 뺀다: 웹에서 되찾을 사람이 없고, 토스 그룹 이름이 웹에 공개되면 안 된다 (2026-12-03)
  having bool_or(not exists (select 1 from auth.users a where a.id = m.user_id and a.email like '%@toss.haenya.app'))
  order by max(m.joined_at) desc, g.name
  limit 5
$$;

drop function if exists public.restore_candidates_by_group(uuid);
create or replace function public.restore_candidates_by_group(p_group uuid)
returns table (user_id uuid, family_name text, given_name text, display_name text, can_pin boolean, claimable boolean, toss boolean)
language sql stable security definer set search_path = public, auth as $$
  select m.user_id, p.family_name, p.given_name,
         coalesce(p.family_name || p.given_name, p.nickname),
         exists (select 1 from public.user_pins u where u.user_id = m.user_id)
           and exists (select 1 from auth.users a where a.id = m.user_id and a.email like '%@users.haenya.app'),
         false,
         exists (select 1 from auth.users a where a.id = m.user_id and a.email like '%@toss.haenya.app')
  from public.group_members m
  join public.profiles p on p.id = m.user_id
  where m.group_id = p_group
  order by m.joined_at
$$;

-- 로그인 비밀번호 다시 맞추기(내부용). 서버 비밀값(HAENYA_AUTH_SECRET)이 바뀌어도(2026-12 Workers로 옮김)
-- 숫자 4자리·미리 만든 자리 확인을 통과한 사람의 비밀번호를 서버가 새로 만든 값으로 맞춘다.
-- 이미 같으면 아무것도 안 한다. 관리자 열쇠를 서버에 두지 않으려고 DB에서 한다(다른 기기 로그인도 안 풀림).
create or replace function public.sync_login_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if p_password is null or length(p_password) < 20 then return; end if;
  update auth.users
     set encrypted_password = crypt(p_password, gen_salt('bf', 10)), updated_at = now()
   where id = p_user and email like '%@users.haenya.app'
     and (encrypted_password is null or encrypted_password = '' or encrypted_password <> crypt(p_password, encrypted_password));
end $$;

-- 미리 만든 자리에 처음 들어오기: 초대 코드 + 그 그룹의 미리 만든 멤버(숫자 아직 없음)일 때만 (가짜) 이메일을 돌려준다
-- → 서버(/api/claim)가 비밀번호를 만들어 로그인 → 앱은 프로필 미완성이라 /login에서 성·이름·숫자·약관을 채운다
-- p_password: 서버가 만든 비밀번호. 통과하면 그 값으로 맞춘다(sync_login_password).
drop function if exists public.claim_account(uuid, text);
create or replace function public.claim_account(p_user uuid, p_code text, p_password text default null)
returns text language plpgsql security definer set search_path = public, auth as $$
declare
  addr text;
begin
  select a.email into addr
  from public.groups g
  join public.group_members m on m.group_id = g.id and m.user_id = p_user
  join public.profiles p on p.id = p_user and p.is_placeholder
  join auth.users a on a.id = p_user and a.email like '%@users.haenya.app'
  where g.id = (select r.group_id from public.resolve_invite(p_code) r)
    and not exists (select 1 from public.user_pins u where u.user_id = p_user);
  if addr is not null then perform public.sync_login_password(p_user, p_password); end if;
  return addr;
end $$;

-- 4자리 확인. 맞으면 그 계정의 (가짜) 이메일을 돌려준다 → 서버(/api/restore)가 비밀번호를 만들어 로그인
-- p_password: 서버가 만든 비밀번호. 맞으면 그 값으로 맞춘다(sync_login_password).
drop function if exists public.verify_pin(uuid, text);
create or replace function public.verify_pin(p_user uuid, p_pin text, p_password text default null)
returns table (status text, email text)
language plpgsql security definer set search_path = public, extensions, auth as $$
#variable_conflict use_column
declare
  r public.user_pins;
  addr text;
begin
  select a.email into addr from auth.users a where a.id = p_user and a.email like '%@users.haenya.app';
  select * into r from public.user_pins where user_id = p_user for update;
  if not found or addr is null then
    return query select 'NO_PIN'::text, null::text; return;
  end if;
  if r.locked_until is not null and r.locked_until > now() then
    return query select 'LOCKED'::text, null::text; return;
  end if;
  if r.pin_hash = crypt(p_pin, r.pin_hash) then
    update public.user_pins set failed_count = 0, locked_until = null, day_fails = 0, day_since = null where user_id = p_user;
    perform public.sync_login_password(p_user, p_password);
    return query select 'OK'::text, addr; return;
  end if;
  -- 5번 틀리면 15분 잠금. 하루(첫 실수부터 24시간)에 15번 틀리면 그 24시간이 끝날 때까지 잠금
  update public.user_pins
     set failed_count = case when failed_count + 1 >= 5 then 0 else failed_count + 1 end,
         locked_until = case when failed_count + 1 >= 5 then now() + interval '15 minutes' else null end,
         day_fails = case when day_since is null or day_since < now() - interval '1 day' then 1 else day_fails + 1 end,
         day_since = case when day_since is null or day_since < now() - interval '1 day' then now() else day_since end
   where user_id = p_user
  returning * into r;
  if r.day_fails >= 15 then
    update public.user_pins set locked_until = greatest(r.locked_until, r.day_since + interval '1 day') where user_id = p_user;
  end if;
  return query select 'WRONG'::text, null::text;
end $$;

-- 그룹장이 멤버의 숫자를 초기화 → 임시 4자리를 돌려준다(그룹장이 멤버에게 알려줌)
create or replace function public.reset_member_pin(p_group_id uuid, p_user uuid)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  pin text := lpad((floor(random() * 10000))::int::text, 4, '0');
begin
  if not exists (select 1 from public.groups where id = p_group_id and owner_id = auth.uid()) then
    raise exception 'NOT_OWNER';
  end if;
  if not exists (select 1 from public.group_members where group_id = p_group_id and user_id = p_user) then
    raise exception 'TARGET_NOT_IN_GROUP';
  end if;
  insert into public.user_pins (user_id, pin_hash, is_temp, failed_count, locked_until, updated_at)
  values (p_user, crypt(pin, gen_salt('bf', 8)), true, 0, null, now())
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash, is_temp = true, failed_count = 0, locked_until = null, day_fails = 0, day_since = null, updated_at = now();
  -- 그룹장이 멤버 숫자를 초기화하면 그 멤버로 들어갈 수 있다 → 반드시 소식에 남긴다(몰래 못 하게)
  perform public.log_event(p_group_id, 'pin_reset', auth.uid(), p_user);
  return pin;
end $$;

-- ---------------------------------------------------------------------
-- 9-4. 소식: 표가 바뀔 때 남기는 것(트리거) + 읽기
-- ---------------------------------------------------------------------

-- 올해 목표 변경 (목표를 낮추면 순위가 오르니 공개한다). 합류 직후 처음 정하는 건 적지 않는다
create or replace function public.log_goal_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.season_goal is distinct from old.season_goal and new.joined_at < now() - interval '10 minutes' then
    perform public.log_event(new.group_id, 'goal_change', new.user_id, null,
                             jsonb_build_object('from', old.season_goal, 'to', new.season_goal));
  end if;
  return new;
end $$;
drop trigger if exists member_goal_log on public.group_members;
create trigger member_goal_log after update of season_goal on public.group_members
  for each row execute function public.log_goal_change();

-- 인증 삭제: 그날 인정 횟수가 실제로 줄 때만 (같은 날 다른 사진이 있으면 그게 인정으로 올라가므로 적지 않는다)
-- 트리거 이름이 checkin_promote_next보다 앞이라 먼저 돈다 → "다른 사진이 남았나"를 올리기 전에 본다
create or replace function public.log_checkin_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.counted
     and coalesce(current_setting('haenya.bulk', true), '') <> '1'
     and exists (select 1 from public.group_members where group_id = old.group_id and user_id = old.user_id)
     and not exists (select 1 from public.checkins c
                     where c.group_id = old.group_id and c.user_id = old.user_id and c.check_date = old.check_date) then
    perform public.log_event(old.group_id, 'checkin_delete', old.user_id, null, jsonb_build_object('date', old.check_date));
  end if;
  return old;
end $$;
drop trigger if exists checkin_log_delete on public.checkins;
create trigger checkin_log_delete after delete on public.checkins
  for each row execute function public.log_checkin_delete();

-- 그룹 이름·주간 목표 변경
create or replace function public.log_group_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.name is distinct from old.name then
    perform public.log_event(new.id, 'group_rename', auth.uid(), null, jsonb_build_object('from', old.name, 'to', new.name));
  end if;
  if new.weekly_goal is distinct from old.weekly_goal then
    perform public.log_event(new.id, 'weekly_goal', auth.uid(), null, jsonb_build_object('from', old.weekly_goal, 'to', new.weekly_goal));
  end if;
  return new;
end $$;
drop trigger if exists group_change_log on public.groups;
create trigger group_change_log after update of name, weekly_goal on public.groups
  for each row execute function public.log_group_change();

-- 이름 변경 (남 행세 방지). 이름이 아직 없던 계정이 처음 정하는 건 적지 않는다
create or replace function public.log_rename()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  was text := coalesce(old.family_name, '') || coalesce(old.given_name, '');
  now_ text := coalesce(new.family_name, '') || coalesce(new.given_name, '');
begin
  if was <> '' and was <> now_ then
    perform public.log_event(m.group_id, 'rename', new.id, null, jsonb_build_object('from', was, 'to', now_))
      from public.group_members m where m.user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists profile_rename_log on public.profiles;
create trigger profile_rename_log after update of family_name, given_name on public.profiles
  for each row execute function public.log_rename();

-- 소식 읽기 (최신순). 읽을 때 "N일째 무소식"(3·7·14·30일)을 빠진 만큼 채워 넣는다
-- (정해진 시각에 도는 작업이 없어서, 누가 열어볼 때 그 날짜 새벽 3시 시각으로 적는다 → 순서가 맞는다)
create or replace function public.group_feed(p_group_id uuid, p_limit int default 60)
returns table (id bigint, kind text, actor uuid, target uuid, data jsonb, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_group_member(p_group_id) then return; end if;
  insert into public.group_events (group_id, kind, target, data, dedupe, created_at)
  select p_group_id, 'silence', b.user_id,
         jsonb_build_object('target_name', b.nickname, 'days', t.days),
         'silence:' || b.user_id || ':' || s.since || ':' || t.days,
         ((s.since + t.days)::timestamp + interval '3 hours') at time zone 'Asia/Seoul'
  from public.group_week_board(p_group_id) b
  join public.profiles p on p.id = b.user_id and not p.is_placeholder   -- 아직 아무도 안 들어온 자리는 뺀다
  cross join lateral (select public.haenya_today() - b.days_silent as since) s
  cross join (values (3), (7), (14), (30)) t(days)
  where b.days_silent >= t.days
  on conflict (group_id, dedupe) where dedupe is not null do nothing;

  return query
  select e.id, e.kind, e.actor, e.target, e.data, e.created_at
  from public.group_events e
  where e.group_id = p_group_id
  order by e.created_at desc, e.id desc
  limit least(greatest(p_limit, 1), 200);
end $$;

-- ---------------------------------------------------------------------
-- 10. 함수 실행 권한
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
-- 주의: Supabase는 새 함수에 authenticated 실행 권한을 자동으로 준다.
-- 내부용 함수(다른 사람 계정·그룹을 건드릴 수 있는 것)는 반드시 따로 막는다.
revoke execute on function
  public.release_membership(uuid, uuid),
  public.delete_user_account(uuid),
  public.sync_login_password(uuid, text),
  public.promote_next_checkin(),
  public.log_event(uuid, text, uuid, uuid, jsonb, text, timestamptz),
  public.log_goal_change(),
  public.log_checkin_delete(),
  public.log_group_change(),
  public.log_rename(),
  public.handle_new_user()
from public, anon, authenticated;
grant execute on function
  public.set_my_pin(text),
  public.my_pin_status(),
  public.reset_member_pin(uuid, uuid),
  public.leave_group(uuid),
  public.delete_my_account(),
  public.remove_checkin_photo(uuid),
  public.create_group(text, int, int),
  public.join_group(text),
  public.submit_checkin(uuid, text, timestamptz, text, boolean),
  public.set_checkin_photo_public(uuid, boolean),
  public.checkin_photo_visible(text),
  public.send_nudge(uuid, uuid),
  public.send_group_nudge(uuid),
  public.my_nudges_today(uuid),
  public.group_feed(uuid, int),
  public.member_weeks(uuid, date, date),
  public.event_bonus(uuid),
  public.group_week_board(uuid),
  public.my_stats(uuid),
  public.my_weeks(uuid, int),
  public.group_week_summary(uuid, date),
  public.group_tab(uuid),
  public.my_tab(uuid),
  public.is_group_member(uuid),
  public.shares_group(uuid),
  public.path_group_id(text),
  public.haenya_today(),
  public.to_check_date(timestamptz),
  public.week_start(date)
to authenticated;
-- 서버(service_role) 전용
grant execute on function public.delete_user_account(uuid) to service_role;
grant execute on function public.restore_candidates(text), public.verify_pin(uuid, text, text),
  public.claim_account(uuid, text, text), public.restore_groups(text), public.restore_candidates_by_group(uuid) to anon, authenticated;
revoke execute on function public.resolve_invite(text) from public, anon, authenticated;
grant execute on function public.get_invite_preview(text), public.haenya_today(),
  public.to_check_date(timestamptz), public.week_start(date)
to anon, authenticated;

-- ---------------------------------------------------------------------
-- 10b. 공개 순위: 이번 주 리그(20명) · 전체 (토스판 먼저, 사용자 결정 2026-12-04)
-- ---------------------------------------------------------------------
-- 2026-12-15부터 웹 계정도(전체 유저가 기본). 이름(given_name)과 이번 주 횟수만 보인다. profiles.league_off = 리그·전체에서 빼기.
-- 리그: 가입을 마친 사람 모두 20명씩(2026-12-16, 순위를 안 열어 본 사람도). 예약 작업 없이 누가 읽을 때 빠진 사람까지 한꺼번에 배정. 월요일(새 주)마다 새로.
alter table public.profiles add column if not exists league_off boolean not null default false;
grant update (league_off) on public.profiles to authenticated;

create table if not exists public.league_members (
  week       date not null,
  user_id    uuid not null references auth.users on delete cascade,
  league     int  not null,
  created_at timestamptz not null default now(),
  primary key (week, user_id)
);
create index if not exists league_members_week_league on public.league_members (week, league);
alter table public.league_members enable row level security;  -- 정책 없음 = 함수로만
revoke all on public.league_members from anon, authenticated;

create or replace function public.is_toss_user(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  -- 토스 계정이거나, 토스로 옮긴(toss_links) 웹 계정
  select exists (select 1 from auth.users a where a.id = p_user and a.email like '%@toss.haenya.app')
      or exists (select 1 from public.toss_links l where l.user_id = p_user)
$$;

-- 이번 주 횟수 (그룹 상관없이 내 인정 인증)
create or replace function public.week_count_of(p_user uuid, p_week date)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.checkins c
  where c.user_id = p_user and c.counted and c.check_date >= p_week and c.check_date < p_week + 7
$$;

-- 공개 순위에 들어가는 사람: 이름·약관까지 마쳤고 빠지기를 안 고른 사람 + 나 (리그와 전체가 같은 기준)
create or replace function public.league_eligible(p public.profiles, p_me uuid)
returns boolean language sql stable set search_path = public as $$
  select not p.is_placeholder
     and (p.id = p_me or (not p.league_off and p.terms_agreed_at is not null and nullif(p.given_name, '') is not null))
$$;

-- 내 리그: {league, rows:[{rank, name, week_count, is_me}]} · 빠지기를 골랐으면 null
create or replace function public.league_board()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  wk date := public.week_start(public.haenya_today());
  lg int;
  res jsonb;
begin
  if uid is null then raise exception 'NOT_LOGGED_IN'; end if;
  -- 2026-12-15 웹 계정도 (전체 유저가 기본, 그룹은 선택 — 사용자 결정). 빠지기를 골랐으면 null
  if coalesce((select league_off from public.profiles where id = uid), false) then
    return null;
  end if;
  -- 아직 이번 주 리그에 없는 사람(가입을 마친 사람 모두 + 나)을 한꺼번에 넣는다 (사용자 결정 2026-12-16).
  -- 최근에 인증한 사람부터 채워서 쉬는 사람끼리만 모인 리그가 앞에 오지 않게.
  if exists (select 1 from public.profiles p where public.league_eligible(p, uid)
               and not exists (select 1 from public.league_members l where l.week = wk and l.user_id = p.id)) then
    perform pg_advisory_xact_lock(hashtext('league:' || wk::text));
    insert into public.league_members (week, user_id, league)
    select wk, n.id, t.last + ((t.filled + n.rn - 1) / 20)::int
    from (
      select p.id, row_number() over (
               order by (select max(c.check_date) from public.checkins c where c.user_id = p.id and c.counted) desc nulls last,
                        p.created_at, p.id) as rn
      from public.profiles p
      where public.league_eligible(p, uid)
        and not exists (select 1 from public.league_members l where l.week = wk and l.user_id = p.id)
    ) n
    cross join (
      select m.last, (select count(*) from public.league_members l where l.week = wk and l.league = m.last) as filled
      from (select coalesce(max(league), 1) as last from public.league_members where week = wk) m
    ) t
    on conflict (week, user_id) do nothing;
  end if;
  select league into lg from public.league_members where week = wk and user_id = uid;
  select jsonb_build_object('league', lg, 'rows', coalesce(jsonb_agg(r order by r.rank, r.name), '[]'::jsonb)) into res
  from (
    select rank() over (order by x.cnt desc)::int as rank, x.name, x.cnt as week_count, x.user_id = uid as is_me,
           x.mochi, x.exercise
    from (
      -- 캐릭터(mochi)와 이번 주 가장 최근 운동(순위 줄 캐릭터 모습, 2026-12-15). 사진은 절대 안 준다
      select l.user_id, coalesce(nullif(p.given_name, ''), p.nickname) as name, public.week_count_of(l.user_id, wk) as cnt,
             p.mochi,
             (select c.exercise from public.checkins c where c.user_id = l.user_id and c.counted and c.check_date >= wk
               order by c.created_at desc limit 1) as exercise
      from public.league_members l join public.profiles p on p.id = l.user_id
      -- 이름 전 손님(2026-12-17~)도 자기 리그를 볼 때 자리가 생기지만, 남의 리그 화면엔 이름·약관을 마친 사람만(2026-12-19)
      where l.week = wk and l.league = lg and public.league_eligible(p, uid)
    ) x
  ) r;
  return res;
end $$;

-- 전체: 가입을 마친 사람 모두(리그와 같은 기준, 2026-12-16) 중 이번 주 횟수 순. 위 10명 + 내 자리 + 전체 인원
create or replace function public.everyone_board()
returns jsonb language sql stable security definer set search_path = public as $$
  with today as (select public.week_start(public.haenya_today()) as wk),
  people as (
    select p.id as user_id, coalesce(nullif(p.given_name, ''), p.nickname) as name,
           public.week_count_of(p.id, (select wk from today)) as cnt
    from public.profiles p
    where public.league_eligible(p, auth.uid())
  ),
  ranked as (
    select rank() over (order by cnt desc)::int as rank, name, cnt as week_count, user_id = auth.uid() as is_me from people
  )
  select case when auth.uid() is null
                or coalesce((select league_off from public.profiles where id = auth.uid()), false) then null
         else jsonb_build_object(
           'total', (select count(*) from ranked),
           'top', coalesce((select jsonb_agg(r order by r.rank, r.name) from (select * from ranked order by rank, name limit 10) r), '[]'::jsonb),
           'me', (select to_jsonb(r) from ranked r where r.is_me limit 1)) end
$$;
-- 방금 한 사람 (사용자 결정 2026-12-15 홈 B안): 그룹 없는 사람 홈에 "전체에서 방금 인증한 사람" 몇 줄.
-- 이름(성 빼고)·캐릭터·운동·시각만. 사진·그룹은 절대 안 준다. 리그·전체 순위에서 빠진 사람(league_off)과 나는 뺀다. 최근 이틀
create or replace function public.recent_public(p_limit int default 3)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null
                or coalesce((select league_off from public.profiles where id = auth.uid()), false) then null
         else coalesce((select jsonb_agg(jsonb_build_object('at', x.at, 'name', x.name, 'mochi', x.mochi, 'exercise', x.exercise) order by x.at desc) from (
           -- 한 사람은 한 줄(가장 최근 인증)
           select * from (
             select distinct on (c.user_id) c.created_at as at, coalesce(nullif(p.given_name, ''), p.nickname) as name, p.mochi, c.exercise
             from public.checkins c join public.profiles p on p.id = c.user_id
             where c.counted and c.check_date >= public.haenya_today() - 1
               and c.user_id <> auth.uid() and not p.league_off and not p.is_placeholder
             order by c.user_id, c.created_at desc) y
           order by y.at desc
           limit least(greatest(coalesce(p_limit, 3), 1), 10)) x), '[]'::jsonb) end
$$;

-- 내부용(위 함수들 안에서만): 앱에서 직접 못 부르게
revoke execute on function public.is_toss_user(uuid), public.week_count_of(uuid, date), public.league_eligible(public.profiles, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 10-1. 이름 금지어 (사용자 결정 2026-12-04, 토스 출시 점검)
-- ---------------------------------------------------------------------
-- 리그·전체 순위·초대 화면에서 모르는 사람에게도 이름이 보인다 → 흔한 욕설·성적 표현·혐오 표현·운영자 사칭을 막는다.
-- 띄어쓰기·숫자·기호를 빼고 소문자로 바꾼 뒤 포함 여부를 본다("시1발", "씨 발"도 걸림). 이미 저장된 이름은 그대로(바꿀 때만 검사).
-- 목록을 바꾸면 haenya/CLAUDE.md "이름 금지어"도 같이 고친다.
create or replace function public.name_banned(p_name text)
returns boolean language sql immutable set search_path = public as $$
  select exists (
    select 1
    from unnest(array[
      -- 욕설
      '씨발','시발','씨빨','씨팔','시팔','씨바','쓰벌','ㅅㅂ','ㅆㅂ','ㅆㅃ','씹','좆','존나','ㅈㄴ',
      '병신','븅신','빙신','ㅂㅅ','새끼','쌔끼','ㅅㄲ','개새','개색','미친놈','미친년','미친새','ㅁㅊ',
      '지랄','ㅈㄹ','염병','엠창','니미','느금','니애미','니엄마','호로새','호로자식','후레자식','썅',
      '쌍년','쌍놈','개년','개놈','걸레','창녀','창년','꺼져','닥쳐','엿먹','뒤져','뒈져','자살',
      -- 성적 표현
      '보지','자지','섹스','쎅스','야동','강간','딸딸이','자위','sex','porn',
      -- 혐오·비하
      '한남충','김치녀','맘충','메갈','일베','틀딱','급식충','애자','장애새',
      -- 영어 욕설
      'fuck','shit','bitch','asshole','dick','pussy','nigg',
      -- 운영자 사칭
      '운영자','관리자','토스팀','토스운영','admin'
    ]) w
    where position(w in lower(regexp_replace(coalesce(p_name, ''), '[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z]', '', 'g'))) > 0)
$$;

create or replace function public.check_profile_name()
returns trigger language plpgsql set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.family_name is distinct from old.family_name
      or new.given_name is distinct from old.given_name or new.nickname is distinct from old.nickname)
     and (public.name_banned(new.given_name) or public.name_banned(new.family_name) or public.name_banned(new.nickname)
          or public.name_banned(coalesce(new.family_name, '') || coalesce(new.given_name, ''))) then
    raise exception 'NAME_BANNED';
  end if;
  return new;
end $$;
drop trigger if exists profiles_name_check on public.profiles;
create trigger profiles_name_check before insert or update on public.profiles
  for each row execute function public.check_profile_name();

create or replace function public.check_group_name()
returns trigger language plpgsql set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.name is distinct from old.name) and public.name_banned(new.name) then
    raise exception 'NAME_BANNED';
  end if;
  return new;
end $$;
drop trigger if exists groups_name_check on public.groups;
create trigger groups_name_check before insert or update on public.groups
  for each row execute function public.check_group_name();

-- ---------------------------------------------------------------------
-- 10-2. 그룹 옮기기 (사용자 결정 2026-12-04)
-- ---------------------------------------------------------------------
-- 이미 다른 그룹에 있는 사람이 초대 링크를 열면 "지금 그룹에서 나가고 이 그룹으로 옮길까요?" → 이 함수.
-- 내 기록은 가져간다: 내 인증(사진 파일은 예전 경로 그대로, 보기 권한은 인증의 그룹 기준이라 새 그룹에서 보인다)·
-- 이전 기록(season_results)·올해 목표·들어온 날(내 시작일·연말 예상이 그대로). 찌르기·소식은 예전 그룹에 남는다.
-- 예전 그룹에 나 혼자였으면 그룹은 지워지고(release_membership), 그룹장이었으면 다음 멤버에게 넘어간다.
create or replace function public.move_group(p_code text)
returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  g public.groups;
  old_m public.group_members;
  gid uuid;
  how text;
begin
  if uid is null then raise exception 'NOT_LOGGED_IN'; end if;
  select r.group_id, r.kind into gid, how from public.resolve_invite(p_code) r;
  select * into g from public.groups where id = gid;
  if not found then raise exception 'INVALID_CODE'; end if;
  select * into old_m from public.group_members where user_id = uid limit 1;
  if not found then return public.join_group(p_code); end if;
  if old_m.group_id = g.id then return g; end if;
  if how = 'expired' then raise exception 'INVITE_EXPIRED'; end if;
  if how <> 'invite' then raise exception 'INVITE_NEEDED'; end if;

  update public.checkins set group_id = g.id where group_id = old_m.group_id and user_id = uid;
  update public.season_results set group_id = g.id where group_id = old_m.group_id and user_id = uid;
  perform public.release_membership(uid, old_m.group_id);
  insert into public.group_members (group_id, user_id, season_goal, joined_at)
  values (g.id, uid, old_m.season_goal, old_m.joined_at);
  perform public.log_event(g.id, 'join', uid, null);
  return g;
end $$;

-- ---------------------------------------------------------------------
-- 11. 사진 저장소 (비공개 버킷)
-- ---------------------------------------------------------------------
-- 경로: {group_id}/{user_id}/{uuid}.jpg  · 같은 그룹 멤버만 읽기 · 본인 폴더에만 올리기·지우기

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkins', 'checkins', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists checkins_photos_select on storage.objects;
-- 내 사진은 언제나, 남의 사진은 그 인증이 "사진도 공개"이고 같은 그룹일 때만 (2026-12-03 모찌 캐릭터 인증)
create policy checkins_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'checkins'
         and (split_part(name, '/', 2) = auth.uid()::text or public.checkin_photo_visible(name)));

drop policy if exists checkins_photos_insert on storage.objects;
create policy checkins_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'checkins'
              and public.is_group_member(public.path_group_id(name))
              and split_part(name, '/', 2) = auth.uid()::text);

drop policy if exists checkins_photos_delete on storage.objects;
create policy checkins_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'checkins' and split_part(name, '/', 2) = auth.uid()::text);

-- 11-1. 공유 카드 그림 (공개 버킷, 사용자 요청 2026-12-07)
-- 토스판은 카카오 SDK를 못 써서, 카톡 링크 미리보기 그림(토스 링크의 ogImageUrl)으로 쓸 카드 그림을 주소로 올려 둔다.
-- 경로: {user_id}/{uuid}.jpg · 본인이 고른 공유 카드만 · 주소를 아는 사람만 볼 수 있음(목록은 본인만) · 탈퇴 때 지움
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('share-cards', 'share-cards', true, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

drop policy if exists share_cards_select on storage.objects;
create policy share_cards_select on storage.objects for select to authenticated
  using (bucket_id = 'share-cards' and split_part(name, '/', 1) = auth.uid()::text);
drop policy if exists share_cards_insert on storage.objects;
create policy share_cards_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'share-cards' and split_part(name, '/', 1) = auth.uid()::text);
drop policy if exists share_cards_delete on storage.objects;
create policy share_cards_delete on storage.objects for delete to authenticated
  using (bucket_id = 'share-cards' and split_part(name, '/', 1) = auth.uid()::text);

-- ---------------------------------------------------------------------
-- 12. 웹 계정 → 토스로 옮기기 (사용자 결정 2026-12-06)
-- ---------------------------------------------------------------------
-- 웹(이름 + 숫자 4자리)에서 쓰던 사람이 토스 미니앱으로 옮겨 가도 기록·그룹·요정이 그대로 가게.
-- 데이터를 복사하지 않고 "토스 식별키 → 웹 계정" 연결만 만든다(toss_links). 웹 계정은 그대로라 웹에서도 계속 들어온다.
--  1) 웹: create_toss_move_code() → 8자리 코드(10분, 한 번만) → 토스 링크 intoss://haenya?move=코드 (또는 토스 설정에서 직접 입력)
--  2) 토스: 자동 로그인된 토스 계정으로 toss_move_preview(코드)로 누구 기록인지 확인 → link_toss_account(코드)
--     → 연결을 만들고, 지금 토스 계정(빈 계정이거나 토스에서 따로 쌓은 기록)은 지운다(사진 파일은 앱이 먼저 지움)
--  3) 토스 앱이 다시 로그인하면 /api/toss-login이 toss_login_email()로 연결된 웹 계정 이메일을 받아 그 계정으로 로그인시킨다.

create or replace function public.normalize_move_code(p_code text)
returns text language sql immutable as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

drop function if exists public.create_toss_move_code();
create or replace function public.create_toss_move_code()
returns table (move_code text, valid_until timestamptz)
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   -- 헷갈리는 I·O·0·1 뺌, 32자
  b bytea := gen_random_bytes(8);
  c text := '';
  i int;
  exp timestamptz := now() + interval '10 minutes';
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if not exists (select 1 from auth.users a where a.id = auth.uid() and a.email like '%@users.haenya.app')
     or not exists (select 1 from public.profiles p where p.id = auth.uid()) then
    raise exception 'MOVE_WEB_ONLY';
  end if;
  for i in 0..7 loop
    c := c || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  delete from public.toss_move_codes where user_id = auth.uid();
  insert into public.toss_move_codes (code_hash, user_id, expires_at)
  values (encode(digest(c, 'sha256'), 'hex'), auth.uid(), exp);
  return query select c, exp;
end $$;

-- 내 계정이 토스로 옮겨졌나 (웹 홈 안내·설정에서)
create or replace function public.my_toss_link()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.toss_links where user_id = auth.uid())
$$;

-- 토스에서: 이 코드가 누구 기록인지 미리 보기(코드를 쓰지는 않는다). 지금 토스 계정에 쌓인 인증 수도 같이(사라진다고 알려 주려고)
drop function if exists public.toss_move_preview(text);
create or replace function public.toss_move_preview(p_code text)
returns table (display_name text, group_name text, my_checkins int)
language plpgsql stable security definer set search_path = public, extensions, auth as $$
declare
  w uuid;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if not exists (select 1 from auth.users a where a.id = auth.uid() and a.email like '%@toss.haenya.app') then
    raise exception 'MOVE_ALREADY';   -- 이미 웹 계정으로 로그인돼 있다(옮긴 뒤)
  end if;
  select t.user_id into w from public.toss_move_codes t
   where t.code_hash = encode(digest(public.normalize_move_code(p_code), 'sha256'), 'hex')
     and t.used_at is null and t.expires_at > now();
  if w is null then raise exception 'MOVE_CODE_INVALID'; end if;
  return query
    select coalesce(p.given_name, p.nickname),
           (select g.name from public.group_members m join public.groups g on g.id = m.group_id where m.user_id = w limit 1),
           (select count(*)::int from public.checkins c where c.user_id = auth.uid())
    from public.profiles p where p.id = w;
end $$;

-- 토스에서: 옮기기. 연결을 만들고 지금 토스 계정은 지운다. 사진 파일은 앱이 먼저 Storage에서 지운다.
create or replace function public.link_toss_account(p_code text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  me uuid := auth.uid();
  my_email text;
  w uuid;
begin
  if me is null then raise exception 'NOT_LOGGED_IN'; end if;
  select a.email into my_email from auth.users a where a.id = me and a.email like '%@toss.haenya.app';
  if my_email is null then raise exception 'MOVE_ALREADY'; end if;
  update public.toss_move_codes set used_at = now()
   where code_hash = encode(digest(public.normalize_move_code(p_code), 'sha256'), 'hex')
     and used_at is null and expires_at > now()
  returning user_id into w;
  if w is null then raise exception 'MOVE_CODE_INVALID'; end if;
  -- 한 웹 계정 = 토스 하나. 다른 토스에 붙어 있었으면 이쪽으로 옮긴다
  delete from public.toss_links where user_id = w or toss_email = my_email;
  insert into public.toss_links (toss_email, user_id) values (my_email, w);
  perform public.delete_user_account(me);
end $$;

-- 서버(/api/toss-login) 전용: 토스 가짜 이메일 → 연결된 웹 계정 이메일(없으면 null).
-- 토스 가짜 이메일은 토스 서버에서 받은 식별키의 해시라 남이 알아낼 수 없고, 돌려주는 이메일만으로는 로그인할 수 없다(비밀번호는 서버 비밀값).
create or replace function public.toss_login_email(p_toss_email text)
returns text language sql stable security definer set search_path = public, auth as $$
  select a.email from public.toss_links l join auth.users a on a.id = l.user_id where l.toss_email = p_toss_email
$$;
revoke execute on function public.normalize_move_code(text) from public, anon, authenticated;
revoke execute on function public.create_toss_move_code(), public.my_toss_link(), public.toss_move_preview(text),
  public.link_toss_account(text) from public, anon;
grant execute on function public.create_toss_move_code(), public.my_toss_link(), public.toss_move_preview(text),
  public.link_toss_account(text) to authenticated;
grant execute on function public.toss_login_email(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 13. 운영자 대시보드 (사용자 요청 2026-12-07, 웹 /admin)
-- ---------------------------------------------------------------------
-- admins 표에 있는 계정만 admin_dashboard()를 읽을 수 있다. 표는 정책이 없어 앱에서 읽거나 쓸 수 없다(SQL로만 추가).
-- 다른 사람이 /admin 주소를 알아도 함수가 NOT_ADMIN으로 거절한다.
create table if not exists public.admins (
  user_id  uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
insert into public.admins (user_id)
  select id from public.profiles where id = 'c57800f0-9a17-4023-841a-6ca84916c412'   -- 천성우
on conflict do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- 한 번에 묶어서: 요약 숫자 · 최근 30일 일별(가입·인증·찌르기·초대) · 회원 목록(마지막 인증 순)
-- 테스트 계정(성 '테'·이름 '테…', scripts/cleanup-test-accounts.sh 규칙과 같음)은 운영자 숫자에서 뺀다(사용자 요청 2026-12-17:
-- 작업 뒤 만드는 테스트 계정이 새 유저처럼 보이지 않게). 지우기 전까지만 있는 계정이라 지운 뒤엔 원래 안 보인다.
create or replace function public.is_test_user(p_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = p_uid and (p.family_name = '테' or coalesce(p.nickname, '') like '테%'))
$$;

create or replace function public.admin_dashboard()
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare
  today date := public.haenya_today();
  wk date := public.week_start(public.haenya_today());
  res jsonb;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;

  with u as (
    select p.id, coalesce(p.nickname, '') as name, p.created_at, p.is_placeholder,
           (not p.is_placeholder and (p.terms_agreed_at is null or p.given_name is null)) as unfinished,
           (a.email like '%@toss.haenya.app' or exists (select 1 from public.toss_links l where l.user_id = p.id)) as toss,
           (select l.linked_at from public.toss_links l where l.user_id = p.id) as moved_at,   -- 웹 → 토스로 옮긴 날
           (select t.updated_at from public.toss_push t where t.user_id = p.id) as push_at,    -- 찌르기 알림 켠 때(없으면 안 켬)
           a.last_sign_in_at,
           m.group_id, g.name as group_name, coalesce(g.weekly_goal, 0) as weekly_goal,
           (select max(c.check_date) from public.checkins c where c.user_id = p.id) as last_check,
           (select count(*) from public.checkins c where c.user_id = p.id and c.counted
              and c.check_date >= make_date(extract(year from today)::int, 1, 1)) as year_count,
           (select count(*) from public.checkins c where c.user_id = p.id and c.counted and c.check_date >= wk) as week_count
    from public.profiles p
    join auth.users a on a.id = p.id
    left join public.group_members m on m.user_id = p.id
    left join public.groups g on g.id = m.group_id
    where a.email is distinct from 'backup@system.haenya.app'   -- 자동 백업 계정(15번)은 회원이 아니다
      and not public.is_test_user(p.id)                          -- 테스트 계정도 뺀다(2026-12-17)
  ),
  days as (select generate_series(today - 29, today, interval '1 day')::date as d)
  select jsonb_build_object(
    'today', today,
    'summary', jsonb_build_object(
      'users', (select count(*) from u where not is_placeholder and not unfinished),
      'unfinished', (select count(*) from u where unfinished),
      'toss', (select count(*) from u where not is_placeholder and not unfinished and toss),
      'web', (select count(*) from u where not is_placeholder and not unfinished and not toss),
      'moved', (select count(*) from u where moved_at is not null),
      'moved_week', (select count(*) from u where public.to_check_date(moved_at) >= wk),
      'push_on', (select count(*) from u where push_at is not null),
      'placeholders', (select count(*) from u where is_placeholder),
      'groups', (select count(*) from public.groups),
      'new_today', (select count(*) from u where not is_placeholder and not unfinished and public.to_check_date(created_at) = today),
      'new_week', (select count(*) from u where not is_placeholder and not unfinished and public.to_check_date(created_at) >= wk),
      'checked_today', (select count(distinct user_id) from public.checkins where check_date = today and counted and not public.is_test_user(user_id)),
      'checked_week', (select count(distinct user_id) from public.checkins where check_date >= wk and counted and not public.is_test_user(user_id)),
      'goal_done_week', (select count(*) from u where weekly_goal > 0 and week_count >= weekly_goal),
      'stopped_7', (select count(*) from u where not is_placeholder and group_id is not null
                      and coalesce(last_check, public.to_check_date(created_at)) <= today - 7),
      'nudges_week', (select count(*) from public.nudges where nudge_date >= wk)
                     + (select count(*) from public.group_nudges where nudge_date >= wk),
      'invites_week', (select count(*) from public.invites where public.to_check_date(created_at) >= wk),
      'joins_week', (select count(*) from public.group_events where kind = 'join' and public.to_check_date(created_at) >= wk)
    ),
    'daily', (select jsonb_agg(jsonb_build_object(
        'd', d,
        'signups', (select count(*) from u where not is_placeholder and not unfinished and public.to_check_date(created_at) = d),
        'checkins', (select count(*) from public.checkins c where c.check_date = d and c.counted and not public.is_test_user(c.user_id)),
        'nudges', (select count(*) from public.nudges n where n.nudge_date = d)
                  + (select count(*) from public.group_nudges n where n.nudge_date = d),
        'invites', (select count(*) from public.invites i where public.to_check_date(i.created_at) = d)
      ) order by d) from days),
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', name, 'group', group_name, 'toss', toss, 'placeholder', is_placeholder, 'unfinished', unfinished,
        'moved', public.to_check_date(moved_at), 'push', public.to_check_date(push_at),
        'joined', public.to_check_date(created_at), 'last_check', last_check,
        'last_seen', public.to_check_date(last_sign_in_at),
        'idle_days', today - coalesce(last_check, public.to_check_date(created_at)),
        'year', year_count, 'week', week_count, 'weekly_goal', nullif(weekly_goal, 0)
      ) order by (last_check is not null), last_check, created_at), '[]') from u)
  ) into res;
  return res;
end $$;
revoke execute on function public.is_admin(), public.admin_dashboard() from public, anon;
revoke execute on function public.is_test_user(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(), public.admin_dashboard() to authenticated;

-- ---------------------------------------------------------------------
-- 14. 찌르기 알림 (토스 푸시, 사용자 요청 2026-12-09)
-- ---------------------------------------------------------------------
-- 토스 사용자가 "찌르기 알림 받기"에 동의하면 서버(/api/push-key)가 토스 서버에서 받은 사용자 식별키를
-- 서버 비밀값으로 암호화해 여기에 둔다(화면·DB는 원래 값을 모른다. 남의 값을 흉내 내 넣을 수도 없다).
-- 누가 나를 찌르면 서버(/api/nudge-push)가 nudge_push_claim()으로 암호문을 받아 풀고 토스 푸시를 보낸다.
create table if not exists public.toss_push (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  key_enc    text not null check (char_length(key_enc) between 20 and 1000),
  updated_at timestamptz not null default now()
);
alter table public.toss_push enable row level security;   -- 정책 없음 = 함수로만
revoke all on public.toss_push from anon, authenticated;

-- 찌르기 한 번에 알림은 한 번만 (보낸 시각)
alter table public.nudges add column if not exists push_at timestamptz;

-- 내 알림 켜기(암호문)·끄기(null). 화면이 아니라 서버(/api/push-key)가 내 로그인으로 부른다. 끄기는 화면도 부른다
create or replace function public.set_toss_push_key(p_key_enc text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if p_key_enc is null then
    delete from public.toss_push where user_id = auth.uid();
  else
    insert into public.toss_push (user_id, key_enc) values (auth.uid(), p_key_enc)
    on conflict (user_id) do update set key_enc = excluded.key_enc, updated_at = now();
  end if;
end $$;

-- 내 찌르기 알림이 켜져 있나 (설정 화면)
create or replace function public.toss_push_on()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.toss_push where user_id = auth.uid())
$$;

-- 서버(/api/nudge-push) 전용, 찌른 사람의 로그인으로 부른다: 오늘 내가 p_to_user를 찔렀고 아직 알림을 안 보냈으면
-- 보낸 것으로 표시하고 받는 사람의 암호문 + 내 이름을 돌려준다. 받는 사람이 알림을 안 켰으면 0행.
-- (암호문은 서버 비밀값 없이는 못 푼다. 찌르기는 하루 1번이라 알림도 하루 1번)
create or replace function public.nudge_push_claim(p_to_user uuid)
returns table (key_enc text, from_name text, from_user uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  nid uuid;
begin
  if uid is null then raise exception 'NOT_LOGGED_IN'; end if;
  select n.id into nid from public.nudges n
   where n.from_user = uid and n.to_user = p_to_user and n.nudge_date = public.haenya_today() and n.push_at is null;
  if nid is null or not exists (select 1 from public.toss_push t where t.user_id = p_to_user) then return; end if;
  update public.nudges set push_at = now() where id = nid;
  return query
  select t.key_enc, coalesce(p.given_name, p.nickname), uid
  from public.toss_push t, public.profiles p
  where t.user_id = p_to_user and p.id = uid;
end $$;

-- 찌르기 알림을 누르면 열리는 화면(/poked): 최근 7일 나를 찌른 사람들(사람마다 마지막 한 번, 최근 순) +
-- 고른 사람(p_from, 없으면 가장 최근)의 공개 인증샷 4장 + 그 사람과 나의 이번 주·올해 횟수
create or replace function public.poke_view(p_from uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  gid uuid;
  d date := public.haenya_today();
  pokers jsonb;
  sel uuid;
begin
  if uid is null then raise exception 'NOT_LOGGED_IN'; end if;
  select m.group_id into gid from public.group_members m where m.user_id = uid limit 1;
  if gid is null then raise exception 'NOT_A_MEMBER'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.from_user, 'name', x.name, 'date', x.nudge_date) order by x.created_at desc), '[]')
    into pokers
  from (
    select distinct on (n.from_user) n.from_user, n.nudge_date, n.created_at, coalesce(p.given_name, p.nickname) as name
    from public.nudges n
    join public.profiles p on p.id = n.from_user
    join public.group_members gm on gm.group_id = gid and gm.user_id = n.from_user
    where n.group_id = gid and n.to_user = uid and n.nudge_date > d - 7
    order by n.from_user, n.created_at desc
  ) x;

  sel := case when p_from is not null and pokers @> jsonb_build_array(jsonb_build_object('user_id', p_from)) then p_from
              else (pokers -> 0 ->> 'user_id')::uuid end;

  return jsonb_build_object(
    'today', d,
    'pokers', pokers,
    'from', sel,
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('path', c.photo_path, 'date', c.check_date) order by c.check_date desc, c.created_at desc)
      from (select * from public.checkins c
            where c.group_id = gid and c.user_id = sel and not c.photo_removed and c.photo_public and not public.photos_private(c.user_id)
            order by c.check_date desc, c.created_at desc limit 4) c), '[]'),
    'board', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', b.user_id, 'name', b.nickname, 'is_me', b.user_id = uid,
               'week_count', b.week_count, 'weekly_goal', b.weekly_goal, 'season_count', b.season_count,
               'season_goal', b.season_goal, 'last_check_date', b.last_check_date)
             order by (b.user_id = uid))
      from public.group_week_board(gid) b where b.user_id in (uid, sel)), '[]')
  );
end $$;

revoke execute on function public.set_toss_push_key(text), public.toss_push_on(), public.nudge_push_claim(uuid),
  public.poke_view(uuid) from public, anon;
grant execute on function public.set_toss_push_key(text), public.toss_push_on(), public.nudge_push_claim(uuid),
  public.poke_view(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 15. 자동 백업 (사용자 결정 2026-12-12: 무료로 직접 백업)
-- ---------------------------------------------------------------------
-- 사이트 서버(Worker, worker/backup.ts)가 30분마다 백업 전용 계정(backup@system.haenya.app, 비밀번호는 서버 비밀값으로 만든 값)으로
-- 로그인해서, 하루 한 번 DB 전체를 JSON으로, 사진은 새로 생긴 것만 Cloudflare KV에 복사한다. 지운 사진은 복사본에서도 지운다.
-- 백업 계정은 backup_users에 있어야만 쓸 수 있다(운영자가 SQL로 넣는다. 처음 한 번: 서버가 계정을 만든 뒤).
create table if not exists public.backup_users (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.backup_users enable row level security;   -- 정책 없음 = 앱에서 못 읽고 못 쓴다

create table if not exists public.backup_log (
  id      bigserial primary key,
  ran_at  timestamptz not null default now(),
  kind    text not null,            -- 'db' | 'photos'
  ok      boolean not null,
  detail  jsonb
);
alter table public.backup_log enable row level security;

create or replace function public.is_backup_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.backup_users where user_id = auth.uid())
$$;

-- DB 전체(public 표 전부 + 로그인 계정 목록)를 JSON 하나로. 백업 계정만
create or replace function public.backup_dump()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t text;
  v jsonb;
  out jsonb := '{}'::jsonb;
begin
  if not public.is_backup_user() then raise exception 'NOT_ALLOWED'; end if;
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'backup_log' order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t) into v;
    out := out || jsonb_build_object(t, v);
  end loop;
  -- 로그인 계정은 비밀번호·토큰 없이 id·이메일·만든 때·가입 정보만
  out := out || jsonb_build_object('auth.users', (
    select coalesce(jsonb_agg(jsonb_build_object('id', j -> 'id', 'email', j -> 'email', 'created_at', j -> 'created_at',
                                                 'raw_user_meta_data', j -> 'raw_user_meta_data')), '[]'::jsonb)
    from (select to_jsonb(u) as j from auth.users u) s));
  return jsonb_build_object('at', now(), 'tables', out);
end $$;

-- 지금 있어야 할 사진 파일 경로(지운 사진 제외). 백업 계정만
create or replace function public.backup_photo_paths()
returns setof text language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_backup_user() then raise exception 'NOT_ALLOWED'; end if;
  return query select c.photo_path from public.checkins c where not c.photo_removed order by c.created_at;
end $$;

-- 백업 결과 남기기(최근 300줄만). 백업 계정만
create or replace function public.backup_report(p_kind text, p_ok boolean, p_detail jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_backup_user() then raise exception 'NOT_ALLOWED'; end if;
  insert into public.backup_log (kind, ok, detail) values (left(p_kind, 20), p_ok, p_detail);
  delete from public.backup_log where id <= (select max(id) - 300 from public.backup_log);
end $$;

-- 백업 계정은 모든 인증 사진을 읽을 수 있다(복사용). 다른 사람에겐 영향 없음(정책은 "또는"으로 더해진다)
drop policy if exists checkins_photos_backup on storage.objects;
create policy checkins_photos_backup on storage.objects for select to authenticated
  using (bucket_id = 'checkins' and public.is_backup_user());

revoke execute on function public.is_backup_user(), public.backup_dump(), public.backup_photo_paths(),
  public.backup_report(text, boolean, jsonb) from public, anon;
grant execute on function public.is_backup_user(), public.backup_dump(), public.backup_photo_paths(),
  public.backup_report(text, boolean, jsonb) to authenticated;

-- =====================================================================
-- 16. 홍보 페이지 이탈 기록 (사용자 요청 2026-12-16, 웹 /2027 → 운영자 /admin)
-- =====================================================================
-- 홍보 페이지에 들어온 사람이 어느 단계에서 떠나는지 센다. 이름·IP 없이 기기에 만든 무작위 번호(vid)만.
-- 단계: view(페이지 봄) → start(시작 버튼) → login(이름 화면) → signup(가입 끝). 첫 인증은 가입한 계정의 checkins로 센다.
-- restore = "나 이미 있어" 누름(참고용). 같은 사람·같은 단계는 1줄만 남긴다(여러 번 눌러도 1).
-- src = 어디서 왔나(주소 ?from= 값, 없으면 들어오기 전 사이트: threads/instagram/kakao/기타/direct).
-- 표는 정책이 없어 앱에서 직접 못 읽고 못 쓴다. 쓰기는 log_funnel(), 읽기는 운영자 admin_funnel()만.
create table if not exists public.page_funnel (
  vid     text not null,
  page    text not null,
  step    text not null check (step in ('view', 'start', 'restore', 'login', 'signup')),
  src     text not null default 'direct',
  user_id uuid references public.profiles (id) on delete set null,
  at      timestamptz not null default now(),
  primary key (vid, page, step)
);
alter table public.page_funnel enable row level security;

-- 비로그인도 부른다. 값 길이를 자르고, 같은 단계는 처음 한 번만(나중에 로그인했으면 계정만 채움).
create or replace function public.log_funnel(p_vid text, p_page text, p_step text, p_src text default 'direct')
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_vid is null or length(p_vid) < 8 or length(p_vid) > 40 or p_vid !~ '^[A-Za-z0-9_-]+$' then return; end if;
  if p_page is null or p_page !~ '^[a-z0-9-]{1,20}$' then return; end if;
  if p_step not in ('view', 'start', 'restore', 'login', 'signup') then return; end if;
  -- 아무나 부를 수 있어서 한 페이지에 하루 5천 줄이 넘으면 더 받지 않는다(장난 막기)
  if (select count(*) from public.page_funnel where page = p_page and at > now() - interval '1 day') > 5000 then return; end if;
  -- 테스트 계정으로 가입을 끝냈으면 그 기기의 기록을 통째로 지우고 끝(2026-12-17: 새 유저처럼 보이지 않게)
  if p_step = 'signup' and auth.uid() is not null and public.is_test_user(auth.uid()) then
    delete from public.page_funnel where vid = p_vid;
    return;
  end if;
  insert into public.page_funnel (vid, page, step, src, user_id)
  values (p_vid, p_page, p_step, coalesce(nullif(left(lower(regexp_replace(coalesce(p_src, ''), '[^A-Za-z0-9_.-]', '', 'g')), 20), ''), 'direct'),
          (select id from public.profiles where id = auth.uid()))
  on conflict (vid, page, step) do update set user_id = coalesce(public.page_funnel.user_id, excluded.user_id),
    -- 처음엔 direct였는데 나중에 출처가 보이면 그 출처로(2026-12-16). 이미 출처가 있으면 처음 것 유지
    src = case when public.page_funnel.src = 'direct' then excluded.src else public.page_funnel.src end;
  -- 같은 기기의 다른 단계 줄도 출처를 맞춘다(운영자 표는 view 줄의 출처로 센다)
  update public.page_funnel set src = (select f.src from public.page_funnel f where f.vid = p_vid and f.page = p_page and f.step = p_step)
   where vid = p_vid and page = p_page and src = 'direct' and step <> p_step;
end $$;

-- 운영자: 최근 p_days일 동안 페이지에 처음 온 사람(이미 회원이던 사람은 뺌)을 어디서 왔나별로, 단계마다 몇 명.
create or replace function public.admin_funnel(p_page text default '2027', p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  with v as (   -- 페이지를 본 방문자 한 명 = 한 줄
    select f.vid, f.src, f.at
    from public.page_funnel f
    where f.page = p_page and f.step = 'view' and f.user_id is null and f.at > now() - make_interval(days => greatest(1, least(p_days, 365)))
  ),
  s as (
    select v.vid, v.src,
      exists (select 1 from public.page_funnel x where x.vid = v.vid and x.page = p_page and x.step = 'start') as start,
      exists (select 1 from public.page_funnel x where x.vid = v.vid and x.page = p_page and x.step = 'restore') as restore,
      exists (select 1 from public.page_funnel x where x.vid = v.vid and x.page = p_page and x.step = 'login') as login,
      (select x.user_id from public.page_funnel x where x.vid = v.vid and x.page = p_page and x.step = 'signup') as uid
    from v
  ),
  t as (
    select src, count(*) as view, count(*) filter (where start) as start, count(*) filter (where login) as login,
      count(*) filter (where uid is not null) as signup,
      count(*) filter (where uid is not null and exists (select 1 from public.checkins c where c.user_id = s.uid)) as checkin,
      count(*) filter (where restore) as restore
    from s group by src
  )
  select jsonb_build_object(
    'page', p_page, 'days', p_days,
    'total', (select jsonb_build_object('view', coalesce(sum(view), 0), 'start', coalesce(sum(start), 0), 'login', coalesce(sum(login), 0),
                'signup', coalesce(sum(signup), 0), 'checkin', coalesce(sum(checkin), 0), 'restore', coalesce(sum(restore), 0)) from t),
    'by_src', coalesce((select jsonb_agg(jsonb_build_object('src', src, 'view', view, 'start', start, 'login', login, 'signup', signup, 'checkin', checkin, 'restore', restore) order by view desc) from t), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d) from
               (select (at at time zone 'Asia/Seoul')::date as d, count(*) as n from v group by 1) dd), '[]'::jsonb)
  ) into res;
  return res;
end $$;

-- 계정을 지우면(탈퇴·테스트 계정 정리) 그 계정이 남긴 기기의 기록도 지운다. 지운 테스트 계정이 "가입 끝"에 남지 않게(2026-12-17)
create or replace function public.page_funnel_forget()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.page_funnel where vid in (select vid from public.page_funnel where user_id = old.id);
  return old;
end $$;
drop trigger if exists profiles_page_funnel_forget on public.profiles;
create trigger profiles_page_funnel_forget before delete on public.profiles
  for each row execute function public.page_funnel_forget();
revoke execute on function public.page_funnel_forget() from public, anon, authenticated;

revoke execute on function public.log_funnel(text, text, text, text), public.admin_funnel(text, int) from public, anon;
grant execute on function public.log_funnel(text, text, text, text) to anon, authenticated;
grant execute on function public.admin_funnel(text, int) to authenticated;

-- 첫 화면(로그인 전, 사용자 결정 2026-12-19 가입 흐름): 방금 한 사람 2줄 + 이번 주 다 같이 몇 번 + "한 번만 해도 몇 위".
-- 이름(성 빼고)·캐릭터·운동·시각·횟수만. 사진·그룹은 절대 안 준다. 순위에서 빠진 사람·테스트 계정·미리 만든 자리는 뺀다.
-- rank_one: 지금 새로 들어오는 사람이 이번 주 1번 하면 몇 위인지(새 사람이 들어갈 마지막 리그 기준, 꽉 찼으면 새 리그 = 1위)
create or replace function public.landing_pulse()
returns jsonb language sql stable security definer set search_path = public as $$
  with wk as (select public.week_start(public.haenya_today()) as w),
  shown as (
    select p.* from public.profiles p
    where not p.is_placeholder and not p.league_off and p.terms_agreed_at is not null
      and nullif(p.given_name, '') is not null and not public.is_test_user(p.id)
  ),
  lastl as (select max(league) as lg, (select count(*) from public.league_members l2 where l2.week = (select w from wk)
              and l2.league = (select max(league) from public.league_members where week = (select w from wk))) as filled
            from public.league_members where week = (select w from wk))
  select jsonb_build_object(
    'recent', coalesce((select jsonb_agg(jsonb_build_object('at', x.at, 'name', x.name, 'mochi', x.mochi, 'exercise', x.exercise) order by x.at desc) from (
      select * from (
        select distinct on (c.user_id) c.created_at as at, p.given_name as name, p.mochi, c.exercise
        from public.checkins c join shown p on p.id = c.user_id
        where c.counted and c.check_date >= public.haenya_today() - 1
        order by c.user_id, c.created_at desc) y
      order by y.at desc limit 2) x), '[]'::jsonb),
    'week_total', (select count(*) from public.checkins c join shown p on p.id = c.user_id
                   where c.counted and c.check_date >= (select w from wk)),
    'rank_one', case when (select lg from lastl) is null or (select filled from lastl) >= 20 then 1
                else 1 + (select count(*) from public.league_members l join shown p on p.id = l.user_id
                          where l.week = (select w from wk) and l.league = (select lg from lastl)
                            and public.week_count_of(l.user_id, (select w from wk)) > 1) end)
$$;
grant execute on function public.landing_pulse() to anon, authenticated;

-- =====================================================================
-- 17. 안 쓰는 손님 계정 정리 (사용자 결정 2026-12-19: 첫 화면 없이 들어오면 바로 계정이 생기니, 인증 없이 3일 지나면 지운다)
-- =====================================================================
-- 지우는 계정 = 아래를 모두 만족할 때만:
--   웹 기기 계정(@users.haenya.app. 토스 계정·백업 계정 backup@system 은 빠짐), 이름(성·이름) 없음, 만든 지 3일 넘음,
--   인증 한 번도 없음(사진 지운 인증 포함), 비밀번호(숫자 4자리) 안 정함, 미리 만든 자리 아님,
--   백업 계정·운영자 아님, 토스 연결 없음, 혼자 아닌 그룹(다른 사람이 있는 그룹)에 없음.
-- 인증이 없으니 Storage 사진도 없다. 내 그룹(혼자)·초대장·리그 자리·이탈 기록은 delete_user_account·연쇄 삭제로 같이 지워진다.
-- 손님 기기는 다음에 열면 로그인이 풀려(session.tsx getUser 확인) 새 손님으로 다시 시작한다.
create or replace function public.idle_guests()
returns table (user_id uuid, created_at timestamptz) language sql stable security definer set search_path = public, auth as $$
  select p.id, p.created_at
  from public.profiles p join auth.users u on u.id = p.id
  where u.email like '%@users.haenya.app'
    and nullif(p.given_name, '') is null and nullif(p.family_name, '') is null
    and not p.is_placeholder
    and p.created_at < now() - interval '3 days'
    and not exists (select 1 from public.checkins c where c.user_id = p.id)
    and not exists (select 1 from public.user_pins x where x.user_id = p.id)
    and not exists (select 1 from public.backup_users x where x.user_id = p.id)
    and not exists (select 1 from public.admins x where x.user_id = p.id)
    and not exists (select 1 from public.toss_links x where x.user_id = p.id)
    and not exists (select 1 from public.group_members m join public.group_members o
                    on o.group_id = m.group_id and o.user_id <> m.user_id where m.user_id = p.id)
  order by p.created_at
$$;

-- 하루 한 번 Worker(백업 계정으로 로그인)가 부른다. 몇 개 지웠는지 돌려준다. 한 번에 최대 200개(이상하게 많으면 나눠서)
create or replace function public.cleanup_idle_guests()
returns int language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  if not public.is_backup_user() then raise exception 'NOT_ALLOWED'; end if;
  for r in select * from public.idle_guests() limit 200 loop
    perform public.delete_user_account(r.user_id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.idle_guests(), public.cleanup_idle_guests() from public, anon, authenticated;
grant execute on function public.cleanup_idle_guests() to authenticated;   -- 안에서 백업 계정만 통과
