import { router, useFocusEffect } from 'expo-router';
import { needsMochiIntro } from '../../lib/mochiIntro';
import { isAway, toAvatar, type Exercise } from '../../lib/mochi';
import { Mochi } from '../../components/Mochi';
import { useCache } from '../../lib/cache';
import { boardKey, loadBoard, loadGroupTab, loadMyTab, MyTab, myKey } from '../../lib/tabData';
import { PushAskToast } from '../../components/PushAskToast';
import { YearCardAsk } from '../../components/YearCardAsk';
import { photosInWeek } from '../../lib/clip';
import { League, leagueKey, loadLeague, nextPlace } from '../../lib/league';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { CreateGroupSheet } from '../../components/CreateGroupSheet';
import { setPref } from '../../lib/prefs';
import { SvgXml } from 'react-native-svg';
import { CheckItem, Label, Notice } from '../../components/Form';
import { PokePicker } from '../../components/PokePicker';
import { HomeProgress } from '../../components/HomeProgress';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { TopBar } from '../../components/TopBar';
import { BonusStar } from '../../components/BonusStar';
import { eventOn } from '../../lib/event';
import { addDays, checkDate, countWord, weekdayLabel, weekName, weekShort } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { makeNudgeCard, makeWeeklyCard } from '../../lib/cards';
import { shareImage } from '../../lib/share';
import { SaveImageSheet } from '../../components/SaveImageSheet';
import { siteUrl } from '../../lib/invite';
import { shareCardToKakao } from '../../lib/kakao';
import { isGuest, isNamed, needsPin, useSession } from '../../lib/session';
import { IS_TOSS } from '../../lib/target';
import { PIN_ASK } from '../../copy/start';
import { SIGNUP } from '../../copy/signup';
import { NameSheet } from '../../components/NameSheet';
import { askFeedView, FeedEvent, feedKey, feedText, feedTime, loadFeed } from '../../lib/feed';
import { isAnnual, paceSentence, seasonPace } from '../../lib/season';
import { supabase } from '../../lib/supabase';
import type { BoardRow, WeekSummary } from '../../lib/types';
import { color, font, home, layout, mochi as mochiSize, radius, space, type } from '../../theme';
import { T } from '../../copy/home';
import { INVITE } from '../../copy/common';
import { sendInviteCard } from '../../lib/inviteShare';
import { track } from '../../lib/track';
import { askPushAfterPoke, pushNudge } from '../../lib/push';

/** 전체에서 방금 인증한 사람 한 줄 (DB recent_public) */
type RecentRow = { at: string; name: string; mochi: unknown; exercise: Exercise | null };

/** 홈 — "오늘 했냐?"에 답하는 화면. 이번 주 n/목표 + 인증 버튼 + 이번 주 순위 + 무소식 찌르기 */
export default function Home() {
  const sess = useSession();
  const { membership, session, profile, refresh } = sess;
  // 이름은 정했고 비밀번호는 아직(2026-12-17부터 비밀번호는 나중에): 인증을 한 번 한 뒤 홈 아래 한 줄
  const askPin = !IS_TOSS && isNamed(sess) && needsPin(sess);
  // 이름 전 손님은 이름 없이 (기본 이름 '친구'를 부르지 않는다)
  const guest = isGuest(sess);
  const [poked, setPoked] = useState<Record<string, boolean>>({});
  const [pokedAll, setPokedAll] = useState(false);
  const [picker, setPicker] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const group = membership?.group;
  const [summary, setSummary] = useState<WeekSummary | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [askName, setAskName] = useState(false);

  const myData = useCache<MyTab>(group && session ? myKey(group.id, session.user.id) : null);
  const rows = useCache<BoardRow[]>(group ? boardKey(group.id) : null) ?? null;
  const feed = useCache<FeedEvent[]>(group ? feedKey(group.id) : null);
  // 진행 카드 아래 내 리그 자리 (토스판 2026-12-04 C안 → 2026-12-15 웹도: 전체 유저가 기본, 순위 탭으로 간다)
  const league = useCache<League>(session ? leagueKey(session.user.id) : null);
  // 그룹 없는 사람(그룹에 나 혼자) 홈의 "방금 한 사람" (사용자 결정 2026-12-15 홈 B안). 이름·캐릭터·운동만
  const [recent, setRecent] = useState<RecentRow[] | null>(null);
  const leagueMe = league?.rows.find((r) => r.is_me) ?? null;
  // 홈에는 최신 소식 2줄만 (사용자 결정 2026-11-10). 누르면 그룹 탭 소식으로
  const news = (feed ?? []).flatMap((e) => { const t = feedText(e); return t ? [{ e, ...t }] : []; }).slice(0, 4); // 홈 순위를 뺀 자리만큼 소식 4줄까지 (2026-12-11)

  const load = useCallback(async () => {
    if (!group) return;
    try {
      await loadBoard(group.id);
    } catch (e) {
      setNotice({ text: errorMessage(e), tone: 'error' });
      return;
    }
    // 그룹·마이 탭을 미리: 화면 코드와 데이터를 뒤에서 받아 둔다 → 탭을 누르면 바로 뜬다
    router.prefetch('/rank');
    router.prefetch('/group');
    router.prefetch('/my');
    loadFeed(group.id).catch(() => undefined);
    loadGroupTab(group.id).catch(() => undefined);
    if (session) loadMyTab(group.id, session.user.id).catch(() => undefined);
    if (session && !profile?.league_off) {
      loadLeague(session.user.id).catch(() => undefined);
      supabase.rpc('recent_public', { p_limit: 3 }).then(({ data }) => setRecent((data as RecentRow[] | null) ?? null));
    }
    // 월요일에는 지난주 결산
    if (new Date(`${checkDate()}T00:00:00Z`).getUTCDay() === 1) {
      const sm = await supabase.rpc('group_week_summary', { p_group_id: group.id }).maybeSingle();
      setSummary((sm.data as WeekSummary | null) ?? null);
    } else setSummary(null);
  }, [group, session, profile?.league_off]);

  // 인증하고 돌아올 때마다 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // 아직 요정(캐릭터)을 안 만든 사람: 처음 한 번 만들기 화면 (사용자 요청 2026-12-03)
  // 처음 온 사람은 첫 인증을 한 뒤에 (2026-12-04: 소개 → 이름 → 홈까지 다른 화면을 끼우지 않는다)
  useFocusEffect(
    useCallback(() => {
      const mine = rows?.find((r) => r.is_me);
      if (!needsMochiIntro(profile) || !mine || mine.season_count < 1) return;
      const t = setTimeout(() => router.push('/mochi?first=1'), 300);
      return () => clearTimeout(t);
    }, [profile, rows]),
  );

  const today = checkDate();
  const me = rows?.find((r) => r.is_me);
  const myName = guest ? '' : (me?.nickname ?? '');
  const doneToday = me?.last_check_date === today;
  // 홈 카드 요정: 가장 최근 인증의 운동 모습(사진은 최근 것부터 온다, 사용자 요청 2026-12-11). 운동 기록이 없으면 서 있기
  const avatar = useMemo(() => toAvatar(profile?.mochi), [profile?.mochi]);
  const recentExercise = myData?.photos.find((p) => p.exercise)?.exercise ?? null;
  // 연간 목표만인 그룹(주간 목표 없음): 큰 숫자는 올해 누적/목표, 순위는 목표 대비 % (DB rank)
  const annual = isAnnual(me ? me.weekly_goal : group?.weekly_goal);
  const goal = me?.weekly_goal ?? group?.weekly_goal ?? 3;
  const count = me?.week_count ?? 0;
  const left = Math.max(0, goal - count);
  const pace = me ? seasonPace(me.season_count, me.season_goal, today, me.start_date) : null;
  // 그룹에 나 혼자 = "그룹 없음" (가입하면 내 그룹이 저절로 생기지만 화면에선 전체 유저로 보인다, 2026-12-15)
  const alone = !!rows && rows.length === 1;
  const weekly = [...(rows ?? [])].sort(
    annual
      ? (a, b) => a.rank - b.rank || a.nickname.localeCompare(b.nickname, 'ko')
      : (a, b) => b.week_count - a.week_count || a.nickname.localeCompare(b.nickname, 'ko'),
  );
  // 홈 카드 요정 말풍선 (사용자 결정 2026-12-11 1-A안): 그날 상태에 맞는 한 문장
  const bubble = useMemo(() => {
    if (!me) return '';
    if (!me.last_check_date) return T.bubble.first;
    if (!doneToday) return me.days_silent >= 2 ? T.bubble.rest(me.days_silent) : T.bubble.notYet;
    const done = new Set(myData?.days ?? []);
    let streak = 0;
    while (done.has(addDays(today, -streak))) streak++;
    if (streak >= 2) return T.bubble.streak(streak);
    if (!annual && count >= goal) return T.bubble.weekDone;
    return T.bubble.done;
  }, [me, doneToday, myData?.days, today, annual, count, goal]);
  // 찌를 수 있는 사람: 오늘 아직 인증 안 한 멤버 (내가 직접 고른다)
  const notToday = weekly.filter((r) => !r.is_me && r.last_check_date !== today);
  const notYetNames = [...notToday].sort((x, y) => (y.days_silent ?? 0) - (x.days_silent ?? 0)).slice(0, 3).map((r) => r.nickname);
  // 첫 주 할 일 (사용자 결정 2026-12-04): 들어온 지 7일 안, 첫 인증·친구 1명 중 남은 게 있으면
  const joinedDays = membership ? (Date.now() - new Date(membership.joined_at).getTime()) / 86400000 : 99;
  const didCheckin = !!me?.last_check_date;
  const invited = weekly.length > 1;
  const showFirstWeek = !!rows && !!me && !alone && joinedDays < 7 && !(didCheckin && invited);

  // 오늘 내가 이미 찌른 사람 (DB 기준이라 새로고침해도 "찔렀다"가 유지된다)
  const loadPoked = useCallback(async () => {
    if (!group) return;
    const { data } = await supabase.rpc('my_nudges_today', { p_group_id: group.id });
    const d = data as { to: string[]; all: boolean } | null;
    if (!d) return;
    setPoked(Object.fromEntries(d.to.map((id) => [id, true])));
    setPokedAll(d.all);
  }, [group]);

  const canPoke = weekly.length > 1 && notToday.length > 0 && doneToday;
  // 찌르기는 오늘 내가 인증해야 열린다 (DB CHECKIN_FIRST, 사용자 결정 2026-11-10)
  const pokeLine = weekly.length < 2 || !rows ? null
    : !notToday.length ? (doneToday ? T.allDone : T.onlyYou)
    : !doneToday ? T.checkinFirst(notToday.length) : null;

  const openPicker = () => {
    setPicker(true);
    loadPoked();
  };

  const weekLabel = () => `${weekShort(today)} · ${weekdayLabel()}`;

  // 공유 링크는 그룹 초대 주소: 받은 사람이 이 그룹 계정이면 바로 홈, 다른 그룹 계정(카톡 브라우저에 예전 계정 등)이면 내 자리 고르기
  const groupLink = () => (group ? `${siteUrl()}/join/${group.invite_code}` : `${siteUrl()}/home`);

  /**
   * 재촉 카드를 카톡으로 보내고, **실제로 보냈을 때만** 찌르기를 기록한다(record).
   * 카톡 창을 취소하거나 공유 창을 닫으면 기록 안 함 (사용자 제보 2026-11-10: 안 보냈는데 찔렀다고 남음).
   * 안 되면 문장 + 링크 공유.
   */
  const shareNudge = async (
    card: Parameters<typeof makeNudgeCard>[0], title: string, description: string, done: string,
    record: () => Promise<boolean>,
  ) => {
    setPicker(false); // 찌르기 창을 먼저 닫아야 "카드 준비됐다" 창이 그 뒤에 숨지 않는다
    const link = groupLink();
    const finish = async () => {
      if (await record()) {
        setNotice({ text: done, tone: 'info' });
        if (group) loadFeed(group.id).catch(() => undefined); // 방금 찌른 게 소식에 바로 보이게
      }
    };
    try {
      const image = await makeNudgeCard(card);
      await shareCardToKakao({ image, title, description, link, buttonTitle: T.kakaoButton });
      await finish();
      return;
    } catch (e) {
      if (e instanceof Error && e.message === 'CANCELLED') {
        setNotice({ text: T.notSent, tone: 'info' });
        return;
      }
      console.warn('nudge card share failed', e);
    }
    const text = `${title} ${description} ${link}`;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && 'share' in navigator) {
        await navigator.share({ text });
      } else if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(text);
        if (await record()) setNotice({ text: T.copied, tone: 'info' });
        return;
      } else {
        const r = await Share.share({ message: text });
        if (r.action === Share.dismissedAction) throw new Error('CANCELLED');
      }
    } catch {
      setNotice({ text: T.notSent, tone: 'info' });
      return;
    }
    await finish();
  };

  // 한 사람 찌르기: 같은 사람에게 하루 1번 (DB send_nudge). 다른 사람은 따로 찌를 수 있다
  const poke = async (r: BoardRow) => {
    if (!group || poked[r.user_id]) return;
    setNotice(null);
    const days = r.days_silent;
    await shareNudge(
      {
        groupName: group.name,
        weekLabel: weekLabel(),
        callName: T.call(r.nickname),
        // 연간 목표만이면 카드 숫자는 올해 누적/목표
        weekCount: r.weekly_goal == null ? r.season_count : r.week_count,
        weeklyGoal: r.weekly_goal ?? r.season_goal,
        daysSilent: days,
      },
      T.nudgeTitle(T.call(r.nickname)),
      days > 0 ? T.nudgeSilent(days) : T.nudgeWaiting,
      T.nudgeDone(r.nickname),
      async () => {
        const { error } = await supabase.rpc('send_nudge', { p_group_id: group.id, p_to_user: r.user_id });
        if (error && error.message !== 'ALREADY_NUDGED') {
          setNotice({ text: errorMessage(error), tone: 'error' });
          return false;
        }
        setPoked((p) => ({ ...p, [r.user_id]: true }));
        // 받는 사람이 토스에서 찌르기 알림을 켰으면 서버가 토스 푸시를 보낸다 (기다리지 않음)
        if (!error) pushNudge(r.user_id);
        track('nudge_sent', { all: false });
        if (session) askPushAfterPoke(session.user.id).catch(() => undefined);
        return true;
      },
    );
  };

  // 다 같이 찌르기 ("얘들아 했냐?"): 단톡방용, 하루 1번 (DB send_group_nudge). 이름은 화면의 "오늘 안 한 사람"
  const pokeAll = async () => {
    if (!group || pokedAll) return;
    setNotice(null);
    const names = notToday.map((x) => x.nickname);
    if (!names.length) return;
    await shareNudge(
      { groupName: group.name, weekLabel: weekLabel(), callName: T.allCall, weekCount: 0, weeklyGoal: 0, daysSilent: 0, group: { names } },
      T.allTitle,
      T.allDescription(names),
      T.allDone2,
      async () => {
        const { error } = await supabase.rpc('send_group_nudge', { p_group_id: group.id });
        if (error && error.message !== 'ALREADY_NUDGED') {
          setNotice({ text: errorMessage(error), tone: 'error' });
          return false;
        }
        setPokedAll(true);
        track('nudge_sent', { all: true });
        if (session) askPushAfterPoke(session.user.id).catch(() => undefined);
        return true;
      },
    );
  };

  const weeklyCard = async () => {
    if (!summary || !group) return;
    setCardBusy(true);
    try {
      const blob = await makeWeeklyCard({
        groupName: group.name,
        weekLabel: T.weeklyLabel(summary.week.slice(0, 4), weekShort(summary.week)),
        groupTotal: summary.group_total,
        groupTarget: summary.group_target ?? 0,
        achievedMembers: summary.achieved_members,
        nudgeCount: summary.nudge_count,
      });
      if ((await shareImage(blob, 'haenya-weekly.jpg')) === 'manual') setSheet(URL.createObjectURL(blob));
    } catch {
      setNotice({ text: T.cardFailed, tone: 'error' });
    }
    setCardBusy(false);
  };

  return (
    <View style={styles.wrap}>
    <Screen>
      {summary && summary.member_count > 0 ? (
        // 지난주 결산: 한 줄 (토스 위쪽 바만큼 짧은 화면에서도 홈이 한 화면에 들어오게, 2026-12-07).
        // 주간 목표 그룹은 줄 전체 또는 "카드 →"를 누르면 주간 결산 카드
        <Pressable
          style={styles.summary}
          disabled={summary.group_target == null || cardBusy}
          accessibilityRole={summary.group_target != null ? 'button' : undefined}
          onPress={weeklyCard}
        >
          <Text style={[type.caption, styles.summaryText, { color: color.panelText }]} numberOfLines={1}>
            <Text style={font.bodyBold}>{T.lastWeek}</Text>
            {'  '}
            {summary.group_target == null
              ? T.summaryAnnual(summary.group_total, summary.achieved_members, summary.nudge_count)
              : T.summaryWeekly(summary.group_total, summary.group_target, summary.achieved_members, summary.nudge_count)}
          </Text>
          {/* 지난주에 내 사진이 있으면 그 주 영상 (사진 1초씩) */}
          {myData && photosInWeek(myData.photos, summary.week) > 0 ? (
            <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push(`/clip?week=${summary.week}` as never)}>
              <Text style={[type.caption, { color: color.panelText }]}>{T.weekClip}</Text>
            </Pressable>
          ) : null}
          {summary.group_target != null ? (
            <Text style={[type.caption, { color: color.panelText }]}>{cardBusy ? T.weeklyCardBusy : T.weeklyCard}</Text>
          ) : null}
        </Pressable>
      ) : null}
      {eventOn(today) ? (
        // 연말 2+1 이벤트 기간: 오른쪽 위를 이벤트 입구로 (높이는 그대로)
        <View style={styles.topRow}>
          <Text style={[type.caption, { color: color.black }]} numberOfLines={1}>{alone ? T.allTop(weekName(today)) : `${group?.name ?? ''} · ${weekName(today)}`}</Text>
          <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/event')} style={styles.eventLink}>
            <BonusStar size={12} label={T.eventLink} />
          </Pressable>
        </View>
      ) : (
        alone ? <TopBar left={T.allTop(weekName(today))} /> : <TopBar left={group?.name ?? ''} right={T.season(weekName(today))} />
      )}
      <Text style={[type.headline, styles.headline]} adjustsFontSizeToFit numberOfLines={1}>
        {doneToday ? T.headlineDone : T.headlineAsk}
      </Text>
      <Rule />

      <HomeProgress
        avatar={avatar}
        exercise={recentExercise}
        away={isAway(me?.days_silent)}
        bubble={bubble}
        loaded={!!rows}
        days={myData?.days}
        joinedAt={membership?.joined_at}
        annual={annual}
        count={annual ? me?.season_count ?? 0 : count}
        goal={annual ? me?.season_goal ?? '' : goal}
        sentence={me && annual && pace
          ? T.paceLine(myName, paceSentence(pace.diff))
          : me ? T.weekLine(myName, left, countWord(left)) : ''}
        caption={me && annual && pace
          ? T.captionAnnual(pace.pct, me.week_count)
          : me ? (me.rank_by === 'week' ? T.captionFirst(me.season_count, me.season_goal) : T.captionWeekly(me.season_count, me.season_goal, me.rank_weeks)) : ''}
      />

      {/* 토스판 리그 줄: 홈 순위를 뺀 뒤(2026-12-11) 진행 카드 바로 아래 한 줄 */}
      {leagueMe && !profile?.league_off ? (
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.navigate('/rank' as never)} style={styles.league}>
          <Text style={[type.caption, { color: color.black }]}>
            {T.leagueLine(leagueMe.rank, nextPlace(league?.rows ?? [], leagueMe))
              .split(T.leagueRank(leagueMe.rank))
              .flatMap((part, i) => (i ? [<Text key={i} style={{ color: color.textRed }}>{T.leagueRank(leagueMe.rank)}</Text>, part] : [part]))}
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.cta}>
        {alone ? (
          // 그룹 없는 사람: 찌르기 자리에 잠긴 버튼 → 누르면 그룹 만들기 창 (사용자 결정 2026-12-17 2-A안). 빨강은 인증 버튼 하나
          <>
            <View style={styles.ctaPair}>
              <View style={styles.ctaHalf}>
                <Button
                  label={doneToday ? T.oneMore : T.upload}
                  variant={doneToday ? 'secondary' : 'primary'}
                  arrow={false}
                  onPress={() => router.push('/checkin')}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${T.pokeLocked}. ${T.pokeLockedHint}`}
                onPress={() => setCreating(true)}
                style={({ pressed }) => [styles.ctaHalf, styles.locked, pressed && styles.pressed]}
              >
                <SvgXml xml={lockSvg(color.bodyGray)} width={16} height={16} />
                <Text style={[type.button, { color: color.bodyGray }]}>{T.pokeLocked}</Text>
              </Pressable>
            </View>
            <Text style={[type.caption, styles.lockedHint]}>{T.pokeLockedHint}</Text>
          </>
        ) : canPoke ? (
          // 인증한 날: 한 장 더 / 찌르기를 한 줄에 (빨강은 찌르기 하나)
          <View style={styles.ctaPair}>
            <View style={styles.ctaHalf}><Button label={T.oneMore} variant="secondary" arrow={false} onPress={() => router.push('/checkin')} /></View>
            <View style={styles.ctaHalf}><Button variant="poke" fill label={T.pokeN(notToday.length)} onPress={openPicker} /></View>
          </View>
        ) : (
          <Button
            label={doneToday ? T.oneMoreLong : T.upload}
            variant={doneToday ? 'secondary' : 'primary'}
            onPress={() => router.push('/checkin')}
          />
        )}
        {/* 찌르기 안내는 인증 버튼에 딸린 말 → 버튼 바로 아래 (순위·소식 사이에 두면 구분이 흐려진다) */}
        {notToday.length && weekly.length > 1 && rows ? (
          // 홈 순위 대신 오늘 안 한 사람 이름 (사용자 결정 2026-12-11): 오래 무소식인 사람부터 3명
          <Text style={[type.caption, styles.pokeLine]}>
            {T.notYetHead}
            <Text style={styles.names}>{notYetNames.join('·')}</Text>
            {T.notYetTail(notToday.length - notYetNames.length, !doneToday)}
          </Text>
        ) : pokeLine ? <Text style={[type.caption, styles.pokeLine]}>{pokeLine}</Text> : null}
      </View>

      {showFirstWeek && group ? (
        <View style={styles.alone}>
          <Rule />
          <View style={styles.sectionHead}>
            <Label>{T.firstWeek}</Label>
            <Text style={type.caption}>{T.firstCount(Number(didCheckin) + Number(invited))}</Text>
          </View>
          <View>
            <CheckItem done={didCheckin}>{T.firstCheckin}</CheckItem>
            <CheckItem done={invited} right={invited ? null : <Text style={[type.caption, { color: color.textRed }]}>{T.firstInviteHint}</Text>}>
              {T.firstInvite}
            </CheckItem>
          </View>
          {!invited ? (
            <Button variant="secondary" label={INVITE.button2} busy={inviteBusy} onPress={async () => {
              setInviteBusy(true);
              const t = await sendInviteCard(group);
              setInviteBusy(false);
              if (t) setNotice({ text: t, tone: 'info' });
            }} />
          ) : null}
        </View>
      ) : alone && recent?.length ? (
        // 그룹 없는 사람: 전체에서 방금 인증한 사람 (사용자 결정 2026-12-15 홈 B안). 사진은 절대 안 보인다
        <View style={styles.news}>
          <Rule />
          <View style={styles.sectionHead}>
            <Label>{T.recentHead}</Label>
          </View>
          {recent.map((r, i) => (
            <View key={`${r.at}-${i}`} style={styles.recentRow}>
              <Mochi avatar={toAvatar(r.mochi)} exercise={r.exercise} size={mochiSize.rank} />
              <Text style={[type.caption, styles.newsText, { color: color.black }]} numberOfLines={1}>
                <Text style={font.bodyBold}>{r.name}</Text>
                {T.recentLine(r.exercise ? T.exercise[r.exercise] ?? null : null)}
              </Text>
              <Text style={type.caption}>{feedTime(r.at)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {guest && !IS_TOSS ? (
        // 이름 전 손님 (2026-12-19 가입 흐름): 사진이 있으면 이름 한 칸, 없으면 다시 올 주소
        (me?.season_count ?? 0) > 0 || (myData?.days?.length ?? 0) > 0 ? (
          <View style={styles.guestRow}>
            <View style={styles.guestText}>
              <Text style={[font.bodyBold, styles.guestTitle]}>{SIGNUP.homeName}</Text>
              {leagueMe ? <Text style={type.caption}>{SIGNUP.homeNameRank(leagueMe.rank)}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" onPress={() => setAskName(true)} style={styles.guestBtn}>
              <Text style={[font.bodyBold, styles.guestBtnText]}>{SIGNUP.homeNameButton}</Text>
            </Pressable>
          </View>
        ) : Platform.OS === 'web' ? (
          <>
          <View style={styles.guestRow}>
            <View style={styles.guestText}>
              <Text style={[font.bodyBold, styles.guestTitle]}>{SIGNUP.homeAddr}</Text>
              <Text style={type.caption}>{siteUrl().replace(/^https?:\/\//, '')}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => {
                navigator.clipboard?.writeText(siteUrl()).then(
                  () => setNotice({ text: SIGNUP.copied, tone: 'info' }),
                  () => setNotice({ text: SIGNUP.failed, tone: 'error' }),
                );
              }} style={styles.guestBtn}>
              <Text style={[font.bodyBold, styles.guestBtnText]}>{SIGNUP.homeAddrButton}</Text>
            </Pressable>
          </View>
          {/* 첫 화면이 없어져서(2026-12-19) 새 기기의 기존 회원은 여기서 되찾는다 */}
          <Pressable accessibilityRole="link" onPress={() => router.push('/restore')} style={styles.pinAsk}>
            <Text style={type.caption}>{SIGNUP.homeRestore} →</Text>
          </Pressable>
          </>
        ) : null
      ) : null}
      {askName ? <NameSheet visible onClose={() => setAskName(false)} onDone={() => { setAskName(false); load(); }} /> : null}
      {askPin && (myData?.days?.length ?? 0) > 0 ? (
        <Pressable accessibilityRole="link" onPress={() => router.push('/login')} style={styles.pinAsk}>
          <Text style={[type.caption, { color: color.black }]}>{PIN_ASK.line} →</Text>
        </Pressable>
      ) : null}
      {notice ? (
        <View style={styles.notice}>
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </View>
      ) : null}
      {news.length && !alone ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={T.feedAll}
          onPress={() => {
            askFeedView();
            router.navigate('/group');
          }}
          style={styles.news}
        >
          <Rule />
          <View style={styles.sectionHead}>
            <Label>{T.feed}</Label>
            <Text style={[type.caption, { color: color.black }]}>{T.feedMore}</Text>
          </View>
          {news.map((n) => (
            <View key={n.e.id} style={styles.newsRow}>
              <Text style={[type.caption, styles.newsText, { color: n.warn ? color.textRed : color.black }]} numberOfLines={1}>{n.text}</Text>
              <Text style={type.caption}>{feedTime(n.e.created_at)}</Text>
            </View>
          ))}
        </Pressable>
      ) : null}
      <SaveImageSheet uri={sheet} onClose={() => setSheet(null)} />
      <PokePicker
        visible={picker}
        members={notToday}
        poked={poked}
        pokedAll={pokedAll}
        onPoke={poke}
        onPokeAll={pokeAll}
        onClose={() => setPicker(false)}
      />
      {creating && group ? (
        <CreateGroupSheet
          visible
          group={group}
          onClose={() => setCreating(false)}
          onSent={async (_name, text) => {
            setPref(`invited:${group.id}`, '1'); // 그룹 탭이 "친구 기다리는 중"으로
            setCreating(false);
            setNotice({ text, tone: 'info' });
            await refresh();
          }}
        />
      ) : null}
    </Screen>
    {/* 토스판: 찌르기 알림을 아직 안 켠 사람에게 한 번 (2026-12-10). 첫 인증 뒤에만 (2026-12-11) */}
    <PushAskToast ready={(myData?.days?.length ?? 0) > 0} />
    {/* 나의 1년 카드 확인 창 (12월·1월 한 번씩, 2026-12-12). 첫 주 할 일·요정 처음 만들기가 먼저 */}
    <YearCardAsk ready={!!rows && !showFirstWeek && !needsMochiIntro(profile)} />
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(4), paddingBottom: space(2) },
  eventLink: { flexShrink: 0 },
  wrap: { flex: 1 },
  // 웹은 주소창·아래 막대만큼 화면이 짧다(아이폰 Safari 약 690px) → 홈은 제목·숫자를 조금 줄여 한 화면에 맞춘다
  // paddingTop: 줄 높이(0.85)가 글자보다 낮아 윗부분이 잘린다(한 줄 제한 = 넘침 숨김) → 위에 여유를 둔다
  headline: { color: color.red, fontSize: home.headline, lineHeight: home.headline * 0.85, paddingTop: home.headlineTop, paddingBottom: space(1) },
  cta: { paddingTop: space(2), paddingBottom: space(2), gap: space(1) },
  ctaPair: { flexDirection: 'row', gap: space(2) },
  ctaHalf: { flex: 1 },
  locked: { minHeight: 56, borderRadius: radius.button, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(1) },
  lockedHint: { textAlign: 'right' },
  pressed: { opacity: 0.7 },
  pokeLine: { color: color.black },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: space(6) },
  league: { alignSelf: 'flex-end', paddingTop: space(1) },
  names: { ...font.bodyBold, color: color.black },
  alone: { paddingTop: space(3), gap: space(2) },
  notice: { paddingTop: space(2) },
  pinAsk: { minHeight: layout.minTouch, justifyContent: 'center', paddingTop: space(2) },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), marginTop: space(3), padding: space(3), paddingLeft: space(4), borderRadius: radius.card, backgroundColor: color.surface },
  guestText: { flex: 1, gap: 2 },
  guestTitle: { fontSize: 14, color: color.black },
  guestBtn: { minHeight: layout.minTouch, paddingHorizontal: space(4), borderRadius: radius.card, backgroundColor: color.black, justifyContent: 'center' },
  guestBtnText: { fontSize: 14, color: color.cream },
  news: { paddingTop: space(2), paddingBottom: space(1), gap: 2 },
  newsRow: { flexDirection: 'row', gap: space(3), alignItems: 'baseline' },
  newsText: { flex: 1 },
  recentRow: { flexDirection: 'row', gap: space(3), alignItems: 'center', minHeight: 36 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 44, paddingHorizontal: space(4), marginTop: space(3), backgroundColor: color.panel, borderRadius: radius.card },
  summaryText: { flex: 1 },
});

/** 잠긴 찌르기 버튼의 자물쇠 */
const lockSvg = (fill: string) =>
  `<svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="8" rx="2" fill="${fill}"/><path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="${fill}" stroke-width="2" fill="none"/></svg>`;
