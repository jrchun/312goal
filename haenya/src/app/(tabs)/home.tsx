import { router, useFocusEffect } from 'expo-router';
import { needsMochiIntro } from '../../lib/mochiIntro';
import { toAvatar } from '../../lib/mochi';
import { useCache } from '../../lib/cache';
import { boardKey, loadBoard, loadGroupTab, loadMyTab, MyTab, myKey } from '../../lib/tabData';
import { TossMoveToast } from '../../components/TossMoveToast';
import { PushAskToast } from '../../components/PushAskToast';
import { photosInWeek } from '../../lib/clip';
import { League, leagueKey, loadLeague, nextPlace } from '../../lib/league';
import { IS_TOSS } from '../../lib/target';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { CheckItem, Label, Notice } from '../../components/Form';
import { PokePicker } from '../../components/PokePicker';
import { RankRow } from '../../components/RankRow';
import { HomeProgress } from '../../components/HomeProgress';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { TopBar } from '../../components/TopBar';
import { BonusStar } from '../../components/BonusStar';
import { eventOn } from '../../lib/event';
import { checkDate, countWord, weekdayLabel, weekName, weekShort } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { makeNudgeCard, makeWeeklyCard } from '../../lib/cards';
import { shareImage } from '../../lib/share';
import { SaveImageSheet } from '../../components/SaveImageSheet';
import { siteUrl } from '../../lib/invite';
import { shareCardToKakao } from '../../lib/kakao';
import { useSession } from '../../lib/session';
import { askFeedView, FeedEvent, feedKey, feedText, feedTime, loadFeed } from '../../lib/feed';
import { isAnnual, paceSentence, seasonPace } from '../../lib/season';
import { supabase } from '../../lib/supabase';
import type { BoardRow, WeekSummary } from '../../lib/types';
import { color, font, home, radius, space, type } from '../../theme';
import { T } from '../../copy/home';
import { INVITE } from '../../copy/common';
import { sendInviteCard } from '../../lib/inviteShare';
import { track } from '../../lib/track';
import { askPushAfterPoke, pushNudge } from '../../lib/push';

/** 홈 — "오늘 했냐?"에 답하는 화면. 이번 주 n/목표 + 인증 버튼 + 이번 주 순위 + 무소식 찌르기 */
export default function Home() {
  const { membership, session, profile } = useSession();
  const [poked, setPoked] = useState<Record<string, boolean>>({});
  const [pokedAll, setPokedAll] = useState(false);
  const [picker, setPicker] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const group = membership?.group;
  const [summary, setSummary] = useState<WeekSummary | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);

  const myData = useCache<MyTab>(group && session ? myKey(group.id, session.user.id) : null);
  const rows = useCache<BoardRow[]>(group ? boardKey(group.id) : null) ?? null;
  const feed = useCache<FeedEvent[]>(group ? feedKey(group.id) : null);
  // 토스판: 순위 제목 줄 오른쪽에 내 리그 자리 (사용자 확정 2026-12-04, C안 — 홈 높이 그대로)
  const league = useCache<League>(IS_TOSS && session ? leagueKey(session.user.id) : null);
  const leagueMe = league?.rows.find((r) => r.is_me) ?? null;
  // 홈에는 최신 소식 2줄만 (사용자 결정 2026-11-10). 누르면 그룹 탭 소식으로
  const news = (feed ?? []).flatMap((e) => { const t = feedText(e); return t ? [{ e, ...t }] : []; }).slice(0, 2);

  const load = useCallback(async () => {
    if (!group) return;
    try {
      await loadBoard(group.id);
    } catch (e) {
      setNotice({ text: errorMessage(e), tone: 'error' });
      return;
    }
    // 그룹·마이 탭을 미리: 화면 코드와 데이터를 뒤에서 받아 둔다 → 탭을 누르면 바로 뜬다
    router.prefetch('/group');
    router.prefetch('/my');
    loadFeed(group.id).catch(() => undefined);
    loadGroupTab(group.id).catch(() => undefined);
    if (session) loadMyTab(group.id, session.user.id).catch(() => undefined);
    if (IS_TOSS && session && !profile?.league_off) loadLeague(session.user.id).catch(() => undefined);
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
  const doneToday = me?.last_check_date === today;
  // 홈 카드 요정: 오늘 가장 최근 인증의 운동 모습(사진은 최근 것부터 온다). 안 했으면 서 있기
  const avatar = useMemo(() => toAvatar(profile?.mochi), [profile?.mochi]);
  const todayExercise = myData?.photos.find((p) => p.check_date === today)?.exercise ?? null;
  // 연간 목표만인 그룹(주간 목표 없음): 큰 숫자는 올해 누적/목표, 순위는 목표 대비 % (DB rank)
  const annual = isAnnual(me ? me.weekly_goal : group?.weekly_goal);
  const goal = me?.weekly_goal ?? group?.weekly_goal ?? 3;
  const count = me?.week_count ?? 0;
  const left = Math.max(0, goal - count);
  const pace = me ? seasonPace(me.season_count, me.season_goal, today, me.start_date) : null;
  const weekly = [...(rows ?? [])].sort(
    annual
      ? (a, b) => a.rank - b.rank || a.nickname.localeCompare(b.nickname, 'ko')
      : (a, b) => b.week_count - a.week_count || a.nickname.localeCompare(b.nickname, 'ko'),
  );
  // 순위는 최대 4줄. 내가 4등 밖이면 상위 3명 + 나 (내 자리는 항상 보이게)
  const meIdx = weekly.findIndex((r) => r.is_me);
  // "더 보기"는 그룹 탭(4주 기준)으로 가지 않고 여기서 펼친다 → 같은 이번 주 기준 순위 (사용자 확정 2026-11-10)
  // 홈 순위는 최대 3줄(상위 3명, 내가 밖이면 상위 2명 + 나) — 소식 2줄까지 한 화면에 (사용자 확정 2026-12-04)
  const top = meIdx >= 3 ? [...weekly.slice(0, 2), weekly[meIdx]] : weekly.slice(0, 3);
  const shown = expanded ? weekly : top;
  const hiddenCount = weekly.length - top.length;
  // 찌를 수 있는 사람: 오늘 아직 인증 안 한 멤버 (내가 직접 고른다)
  const notToday = weekly.filter((r) => !r.is_me && r.last_check_date !== today);
  // 첫 주 할 일 (사용자 결정 2026-12-04): 들어온 지 7일 안, 첫 인증·친구 1명 중 남은 게 있으면
  const joinedDays = membership ? (Date.now() - new Date(membership.joined_at).getTime()) / 86400000 : 99;
  const didCheckin = !!me?.last_check_date;
  const invited = weekly.length > 1;
  const showFirstWeek = !!rows && !!me && joinedDays < 7 && !(didCheckin && invited);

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
          <Text style={[type.caption, { color: color.black }]} numberOfLines={1}>{`${group?.name ?? ''} · ${weekName(today)}`}</Text>
          <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/event')} style={styles.eventLink}>
            <BonusStar size={12} label={T.eventLink} />
          </Pressable>
        </View>
      ) : (
        <TopBar left={group?.name ?? ''} right={T.season(weekName(today))} />
      )}
      <Text style={[type.headline, styles.headline]} adjustsFontSizeToFit numberOfLines={1}>
        {doneToday ? T.headlineDone : T.headlineAsk}
      </Text>
      <Rule />

      <HomeProgress
        avatar={avatar}
        exercise={todayExercise}
        loaded={!!rows}
        days={myData?.days}
        joinedAt={membership?.joined_at}
        annual={annual}
        count={annual ? me?.season_count ?? 0 : count}
        goal={annual ? me?.season_goal ?? '' : goal}
        sentence={me && annual && pace
          ? T.paceLine(me.nickname, paceSentence(pace.diff))
          : me ? T.weekLine(me.nickname, left, countWord(left)) : ''}
        caption={me && annual && pace
          ? T.captionAnnual(pace.pct, me.week_count)
          : me ? (me.rank_by === 'week' ? T.captionFirst(me.season_count, me.season_goal) : T.captionWeekly(me.season_count, me.season_goal, me.rank_weeks)) : ''}
      />

      <View style={styles.cta}>
        {canPoke ? (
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
        {pokeLine ? <Text style={[type.caption, styles.pokeLine]}>{pokeLine}</Text> : null}
      </View>

      {/* 구획마다 6px 검정 선 + 제목 줄: 순위 / 소식 (사용자 확정 2026-11-11) */}
      <Rule />
      <View style={styles.sectionHead}>
        <Label>{annual ? T.rankAnnual : T.rankWeekly}</Label>
        {leagueMe && !profile?.league_off ? (
          <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.navigate('/group?scope=league' as never)}>
            <Text style={[type.caption, { color: color.black }]}>
              {T.leagueLine(leagueMe.rank, nextPlace(league?.rows ?? [], leagueMe))
                .split(T.leagueRank(leagueMe.rank))
                .flatMap((part, i) => (i ? [<Text key={i} style={{ color: color.textRed }}>{T.leagueRank(leagueMe.rank)}</Text>, part] : [part]))}
            </Text>
          </Pressable>
        ) : hiddenCount > 0 ? (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setExpanded((v) => !v)}>
            <Text style={[type.caption, styles.under]}>{expanded ? T.fold : T.more(hiddenCount)}</Text>
          </Pressable>
        ) : null}
      </View>
      <View>
        {shown.map((r) => (
          <RankRow
            key={r.user_id}
            name={r.nickname}
            value={annual ? `${seasonPace(r.season_count, r.season_goal, today, r.start_date).pct}%` : String(r.week_count)}
            isMe={r.is_me}
            daysSilent={r.days_silent}
            compact
          />
        ))}
        {news.length ? null : <Rule weight="row" />}
        {/* 리그 줄이 제목 줄 오른쪽을 쓰면 "외 N명 더 보기"는 순위 아래로 */}
        {leagueMe && !profile?.league_off && hiddenCount > 0 ? (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setExpanded((v) => !v)} style={styles.moreBelow}>
            <Text style={[type.caption, styles.under]}>{expanded ? T.fold : T.more(hiddenCount)}</Text>
          </Pressable>
        ) : null}
      </View>
      {showFirstWeek && group ? (
        <View style={styles.alone}>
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
      ) : weekly.length === 1 && group ? (
        // 혼자면 할 일(초대)을 바로 누를 수 있게 (예전엔 문장만 있었다)
        <View style={styles.alone}>
          <Text style={type.caption}>{T.alone}</Text>
          <Button variant="secondary" label={INVITE.button2} busy={inviteBusy} onPress={async () => {
            setInviteBusy(true);
            const t = await sendInviteCard(group);
            setInviteBusy(false);
            if (t) setNotice({ text: t, tone: 'info' });
          }} />
        </View>
      ) : null}
      {notice ? (
        <View style={styles.notice}>
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </View>
      ) : null}
      {news.length ? (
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
    </Screen>
    {/* 웹: 토스 정식 오픈 알림(하루 한 번, 2026-12-06). 내 영상 알림은 사용자 요청으로 뺐다(2026-12-06) */}
    <TossMoveToast />
    {/* 토스판: 찌르기 알림을 아직 안 켠 사람에게 한 번 (2026-12-10) */}
    <PushAskToast />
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
  pokeLine: { color: color.black },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: space(6) },
  under: { textDecorationLine: 'underline' },
  moreBelow: { alignSelf: 'flex-end', paddingTop: space(1) },
  alone: { paddingTop: space(3), gap: space(2) },
  notice: { paddingTop: space(2) },
  news: { paddingTop: space(2), paddingBottom: space(1), gap: 2 },
  newsRow: { flexDirection: 'row', gap: space(3), alignItems: 'baseline' },
  newsText: { flex: 1 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 44, paddingHorizontal: space(4), marginTop: space(3), backgroundColor: color.panel, borderRadius: radius.card },
  summaryText: { flex: 1 },
});
