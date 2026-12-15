import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Form';
import { PhotoGrid } from '../../components/PhotoGrid';
import { CreateGroupSheet } from '../../components/CreateGroupSheet';
import { Mochi } from '../../components/Mochi';
import { getPref, setPref } from '../../lib/prefs';
import { PhotoViewer, ViewerPhoto } from '../../components/PhotoViewer';
import { RankRow } from '../../components/RankRow';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { checkDate } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { fitName, useHeadlineWidth } from '../../lib/fit';
import { copyOrShareInvite } from '../../lib/invite';
import { deleteCheckin, setCheckinPhotoPublic } from '../../lib/account';
import { isAway, toAvatar, wallColor, type Avatar, type Exercise } from '../../lib/mochi';
import { sendInviteCard } from '../../lib/inviteShare';
import { TopBar } from '../../components/TopBar';
import { useCache } from '../../lib/cache';
import { FeedEvent, feedClock, feedDay, feedKey, feedText, loadFeed, takeFeedView } from '../../lib/feed';
import { thumbOf } from '../../lib/photos';
import { GroupTab, groupKey, loadBoard, loadGroupTab, loadMyTab } from '../../lib/tabData';
import { useSession } from '../../lib/session';
import { isAnnual, seasonPace } from '../../lib/season';
import { color, font, layout, line, mochi as mochiSize, radius, space, type } from '../../theme';
import { T } from '../../copy/group';

/** 그룹 없음 화면의 친구 캐릭터 둘 (예시) */
const TRIO: Avatar[] = [
  { skin: 'light', hair: 'f_bob', hairColor: 'brown', wall: 'pink' },
  { skin: 'tan', hair: 'm_short_crop', hairColor: 'black', wall: 'mint' },
];
/** 기다리는 중 화면 멤버 칸 (요정 60 = 120의 절반) */
const SLOT = 60;

/** 그룹 — 최근 4주 달성 순위 + 이번 주 인증샷 모음 + 초대 링크 */
export default function Group() {
  const { membership, session, profile, refresh } = useSession();
  // 내 사진 나만 보기를 켰으면 한 장씩 보이기/숨기기는 뜻이 없어서 뺀다 (2026-12-15)
  const allPrivate = !!profile?.photos_private;
  const headW = useHeadlineWidth();
  const group = membership?.group;
  const me = session?.user.id;
  const key = group ? groupKey(group.id) : null;
  const data = useCache<GroupTab>(key);
  const board = data?.board ?? [];
  const photos = data?.checkins ?? [];
  const urls = data?.urls ?? {};
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [moreBusy, setMoreBusy] = useState(false);
  const [view, setView] = useState<'rank' | 'photos' | 'feed'>('rank');
  // 그룹에 나 혼자 = 화면에선 "그룹 없음" (사용자 결정 2026-12-15: 전체 유저가 기본, 그룹은 선택). 순위(리그)는 순위 탭으로 옮겼다
  const alone = !!data && board.length <= 1;
  const [creating, setCreating] = useState(false);
  // 초대를 보낸 뒤엔 "친구 기다리는 중" (이 기기에 기억)
  const [sentTick, setSentTick] = useState(0);
  const waiting = useMemo(() => !!group && getPref(`invited:${group.id}`) === '1', [group, sentTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const feed = useCache<FeedEvent[]>(group ? feedKey(group.id) : null);

  // 저장된 게 있으면 바로 보여주고, 탭에 올 때마다 뒤에서 새로 받는다 (요청 1번)
  const load = useCallback(async () => {
    if (!group) return;
    try {
      loadFeed(group.id).catch(() => undefined);
      await loadGroupTab(group.id);
    } catch (e) {
      setNotice(errorMessage(e));
    }
  }, [group]);

  useFocusEffect(
    useCallback(() => {
      if (takeFeedView()) setView('feed'); // 홈의 "소식"을 누르고 왔으면 소식 칸부터
      load();
    }, [load]),
  );

  const names = useMemo(() => Object.fromEntries(board.map((r) => [r.user_id, r.nickname])), [board]);
  // 멤버별 모찌 (꾸미지 않은 사람은 기본 모찌)
  const mochiOf = useMemo(() => {
    const m = data?.mochi ?? {};
    return (uid: string) => toAvatar(m[uid]);
  }, [data?.mochi]);
  // 순위 줄 요정: 이번 주 가장 최근 인증의 운동 모습 (없으면 서 있기)
  const lastExercise = useMemo(() => {
    const m: Record<string, { at: string; ex: Exercise | null }> = {};
    for (const p of photos) if (!m[p.user_id] || p.created_at > m[p.user_id].at) m[p.user_id] = { at: p.created_at, ex: p.exercise ?? null };
    return m;
  }, [photos]);
  const urlOf = (path: string | null) => (path ? urls[path] : undefined);
  const thumbUrlOf = (path: string | null) => (path ? urls[thumbOf(path)] : undefined);
  const ranked = [...board].sort((a, b) => a.rank - b.rank || a.nickname.localeCompare(b.nickname, 'ko'));

  // 크게 보기: 이번 주 사진 전체를 넘겨서 좌우로 넘기고 아래 줄에서 고른다
  const viewerPhotos: ViewerPhoto[] = useMemo(
    () =>
      photos.map((p) => {
        const [, m, d] = p.check_date.split('-');
        return {
          id: p.id,
          // 사진을 숨긴 남의 인증은 주소가 없다 → 모찌가 대신
          url: urlOf(p.photo_path),
          thumb: thumbUrlOf(p.photo_path),
          mochi: mochiOf(p.user_id),
          exercise: p.exercise,
          photoPublic: p.user_id === me && !allPrivate ? p.photo_public !== false : undefined,
          title: names[p.user_id] ?? '',
          subtitle: `${Number(m)}월 ${Number(d)}일${p.date_verified ? '' : T.unverifiedTail}`,
          // 내 사진은 여기서도 지울 수 있다(마이 탭과 같은 동작, 사용자 요청 2026-11-11).
          // 이번 주 사진 목록이라 같은 날 내 사진은 다 들어 있다 → 그날 인정된 단 한 장이면 "횟수도 뺄까?"
          canDelete: p.user_id === me,
          bonus: p.bonus,
          askCount: p.user_id === me && p.counted && !photos.some((o) => o.id !== p.id && o.user_id === me && o.check_date === p.check_date),
        };
      }),
    [photos, urls, names, me, mochiOf, allPrivate],
  );

  const invite = async () => {
    if (!group) return;
    const r = await copyOrShareInvite(group.id);
    setNotice(r === 'copied' ? T.copied : r === 'failed' ? T.copyFailed : '');
  };

  const year = checkDate().slice(0, 4);
  const annual = isAnnual(board.length ? board[0].weekly_goal : group?.weekly_goal);

  const rankList = (
    <View>
      {ranked.map((r) => (
        <RankRow
          key={r.user_id}
          rank={r.rank}
          name={r.nickname}
          value={annual ? `${seasonPace(r.season_count, r.season_goal, undefined, r.start_date).pct}%`
            : r.rank_by === 'week' ? T.thisWeek(r.week_count) : T.weeks(r.rank_weeks)}
          sub={`${r.season_count} / ${r.season_goal}`}
          isMe={r.is_me}
          mochi={{ avatar: mochiOf(r.user_id), exercise: lastExercise[r.user_id]?.ex, away: isAway(r.days_silent) }}
          compact
        />
      ))}
      <Rule weight="row" />
      <Text style={[type.caption, styles.note]}>
        {annual ? T.rankNoteAnnual : board[0]?.rank_by === 'week' ? T.rankNoteFirst : T.rankNoteWeekly(group?.weekly_goal ?? 3)}
      </Text>
    </View>
  );
  const items = photos.map((p) => ({
    id: p.id,
    url: urlOf(p.photo_path),
    thumb: thumbUrlOf(p.photo_path),
    mochi: mochiOf(p.user_id),
    exercise: p.exercise,
    // 내 인증인데 사진을 숨겼으면: 남이 보는 대로 모찌 + "사진 나만"
    photoHidden: p.user_id === me && p.photo_public === false,
    label: names[p.user_id],
    isMe: p.user_id === me,
    unverified: !p.date_verified,
    bonus: p.bonus,
  }));
  // 소식: 날짜별로 묶어 한 줄씩. 숫자 초기화만 빨간 글씨(감시용)
  const lines = (feed ?? []).flatMap((e) => {
    const t = feedText(e);
    return t ? [{ e, ...t }] : [];
  });
  const feedList = (
    <View>
      {!feed ? <Text style={type.caption}>{T.loading}</Text> : null}
      {feed && !lines.length ? <Text style={[type.sentence, { color: color.black }]}>{T.noFeed}</Text> : null}
      {lines.map((l, i) => {
        const day = feedDay(l.e.created_at);
        const first = i === 0 || feedDay(lines[i - 1].e.created_at) !== day;
        return (
          <View key={l.e.id}>
            {first ? <Text style={[type.label, styles.feedDay, i > 0 && styles.feedDayGap]}>{day}</Text> : null}
            <View style={styles.feedRow}>
              <Text style={[type.sentence, styles.feedText, { color: l.warn ? color.textRed : color.black }]}>{l.text}</Text>
              <Text style={type.caption}>{feedClock(l.e.created_at)}</Text>
            </View>
          </View>
        );
      })}
      {lines.length ? <Text style={[type.caption, styles.note]}>{T.feedNote}</Text> : null}
    </View>
  );
  const empty = <Text style={[type.sentence, { color: color.black }]}>{T.noPhotos}</Text>;

  if (alone && group && !waiting) {
    // 그룹 없음: 그룹을 만들고 친구를 부르자 (사용자 결정 2026-12-15). 캐릭터 셋은 화면 안 일러스트 예외(요정)
    return (
      <Screen>
        <TopBar left={T.noGroupHead} />
        <Text style={styles.emptyTitle}>{T.noGroupTitle}</Text>
        <View style={styles.trio}>
          <Mochi avatar={TRIO[0]} exercise="yoga" size={mochiSize.home} style={styles.trioSide} />
          <Mochi avatar={toAvatar(profile?.mochi)} exercise="strength" size={mochiSize.home} />
          <Mochi avatar={TRIO[1]} exercise="run" size={mochiSize.home} style={styles.trioSide} />
        </View>
        <Text style={styles.lead}>{T.noGroupLead}</Text>
        <View style={styles.points}>
          {T.noGroupPoints.map((p, i) => (
            <View key={p} style={styles.point}>
              <Text style={[type.caption, styles.pointNo]}>{i + 1}</Text>
              <Text style={[type.sentence, styles.pointText]}>{p}</Text>
            </View>
          ))}
        </View>
        <Notice>{notice}</Notice>
        <View style={styles.emptyCta}>
          <Button label={T.noGroupCreate} onPress={() => setCreating(true)} />
          <Text style={[type.caption, styles.center]}>{T.noGroupHasLink}</Text>
        </View>
        {creating ? <CreateGroupSheet
          visible
          group={group}
          onClose={() => setCreating(false)}
          onSent={async (_name, text) => {
            setPref(`invited:${group.id}`, '1');
            setCreating(false);
            setNotice(text);
            setSentTick((n) => n + 1);
            await refresh();
          }}
        /> : null}
      </Screen>
    );
  }

  if (alone && group) {
    // 초대를 보낸 뒤: 나 + 빈자리, "친구 기다리는 중"
    return (
      <Screen>
        <View style={styles.top}>
          <Text style={[type.caption, { color: color.black }]}>{T.head(year, 1, annual, group.weekly_goal ?? 3)}</Text>
          <Button variant="text" label={T.invite} onPress={invite} />
        </View>
        {(() => {
          const fit = fitName(group.name, 56, headW);
          return <Text style={[styles.title, fit.style]} numberOfLines={fit.lines}>{group.name}</Text>;
        })()}
        <View style={styles.slots}>
          <View style={styles.slot}>
            <View style={[styles.slotBox, { backgroundColor: wallColor(toAvatar(profile?.mochi)) }]}>
              <Mochi avatar={toAvatar(profile?.mochi)} size={SLOT} />
            </View>
            <Text style={[type.caption, styles.slotName]} numberOfLines={1}>{board[0]?.nickname ?? ''}</Text>
          </View>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.slot}>
              <View style={[styles.slotBox, styles.slotEmpty]}><Text style={styles.plus}>+</Text></View>
            </View>
          ))}
        </View>
        <Text style={styles.lead2}>{T.waitTitle}</Text>
        <Text style={type.caption}>{T.waitNote}</Text>
        <Notice>{notice}</Notice>
        <View style={styles.emptyCta}>
          <Button variant="secondary" label={T.waitMore} busy={moreBusy} onPress={async () => {
            setMoreBusy(true);
            const t = await sendInviteCard(group);
            setMoreBusy(false);
            if (t) setNotice(t);
          }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.top}>
        <Text style={[type.caption, { color: color.black }]}>{T.head(year, board.length || '', annual, group?.weekly_goal ?? 3)}</Text>
        <Button variant="text" label={T.invite} onPress={invite} />
      </View>
      {(() => {
        // 긴 그룹 이름(최대 20자)이 웹에서 잘리지 않게: 줄여서 한 줄, 너무 작아지면 두 줄 (2026-12-15)
        const fit = fitName(group?.name ?? '', 56, headW);
        return <Text style={[styles.title, fit.style]} numberOfLines={fit.lines}>{group?.name ?? ''}</Text>;
      })()}
      <Rule />
      <Notice>{notice}</Notice>

      {!data ? <Text style={[type.caption, styles.loading]}>{T.loading}</Text> : null}

      {data ? (
        <>
          {/* 순위 / 이번 주 사진 중 하나만 보여서 꽉 찬 그룹(12명)도 한 화면에 들어간다 (사용자 확정 A안) */}
          <View style={styles.seg}>
            {(
              [
                ['rank', T.tabRank],
                ['photos', T.tabPhotos(photos.length)],
                ['feed', T.tabFeed],
              ] as const
            ).map(([k, label]) => {
              const on = view === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => setView(k)}
                  style={[styles.segItem, on ? styles.segOn : styles.segOff]}
                >
                  <Text style={[type.tab, { color: on ? color.cream : color.black }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          {view === 'rank' ? rankList : view === 'feed' ? feedList : photos.length ? <PhotoGrid cols={4} items={items} onPress={setOpen} /> : empty}
        </>
      ) : null}

      <PhotoViewer
        photos={viewerPhotos}
        startId={open}
        onClose={() => setOpen(null)}
        onDelete={async (v, keepCount) => {
          const p = photos.find((x) => x.id === v.id);
          if (!p || !p.photo_path || !group) return;
          await deleteCheckin({ id: p.id, photo_path: p.photo_path }, keepCount);
          // 지운 뒤에도 보기는 그대로 — 다음 사진이 그 자리에. 홈 숫자·마이 탭·소식도 새로
          await loadGroupTab(group.id);
          loadBoard(group.id).catch(() => undefined);
          loadFeed(group.id).catch(() => undefined);
          if (me) loadMyTab(group.id, me).catch(() => undefined);
        }}
        onTogglePublic={async (v, makePublic) => {
          if (!group) return;
          await setCheckinPhotoPublic(v.id, makePublic);
          await loadGroupTab(group.id);
          if (me) loadMyTab(group.id, me).catch(() => undefined);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(2) },
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.black, paddingBottom: space(2) },
  seg: { flexDirection: 'row', gap: space(2), paddingTop: space(4), paddingBottom: space(3) },
  segItem: { flex: 1, minHeight: layout.minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: line.box, borderColor: color.black, borderRadius: radius.button },
  segOn: { backgroundColor: color.black },
  segOff: { backgroundColor: color.surface },
  note: { paddingTop: space(2) },
  emptyTitle: { ...type.rankName, fontSize: 34, lineHeight: 40, color: color.black, paddingTop: space(1) },
  trio: { flexDirection: 'row', justifyContent: 'center', paddingTop: space(4) },
  trioSide: { marginHorizontal: -space(3) },
  lead: { ...font.bodyBold, fontSize: 19, lineHeight: 26, color: color.black, textAlign: 'center', paddingTop: space(2) },
  points: { paddingTop: space(3) },
  point: { flexDirection: 'row', gap: space(3), paddingVertical: space(2), borderBottomWidth: line.row, borderBottomColor: color.line },
  pointNo: { width: 16 },
  pointText: { flex: 1, color: color.black },
  emptyCta: { gap: space(2), paddingTop: space(4) },
  center: { textAlign: 'center' },
  slots: { flexDirection: 'row', gap: space(3), paddingTop: space(2) },
  slot: { alignItems: 'center', gap: space(1) },
  slotBox: { width: 64, height: 64, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  slotEmpty: { borderWidth: line.selected, borderColor: color.checkLine, borderStyle: 'dashed' },
  plus: { ...font.bodyBold, fontSize: 24, color: color.bodyGray },
  slotName: { color: color.black, maxWidth: 64 },
  lead2: { ...font.bodyBold, fontSize: 19, lineHeight: 26, color: color.black, paddingTop: space(5) },
  feedDay: { color: color.black, paddingBottom: space(1) },
  feedDayGap: { paddingTop: space(4) },
  feedRow: { flexDirection: 'row', alignItems: 'baseline', gap: space(3), paddingVertical: space(2), borderTopWidth: line.row, borderTopColor: color.line },
  feedText: { flex: 1 },
  loading: { paddingTop: space(5) },
});
