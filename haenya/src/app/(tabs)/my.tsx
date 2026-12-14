import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Label } from '../../components/Form';
import { MyWall } from '../../components/MyWall';
import { PhotoViewer, ViewerPhoto } from '../../components/PhotoViewer';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { deleteCheckin, setCheckinPhotoPublic } from '../../lib/account';
import { Mochi } from '../../components/Mochi';
import { isAway, toAvatar, wallColor } from '../../lib/mochi';
import { T as MT } from '../../copy/mochi';
import { photosInWeek } from '../../lib/clip';
import { checkDate, weekStart } from '../../lib/dates';
import { useCache } from '../../lib/cache';
import { thumbOf } from '../../lib/photos';
import { boardKey, loadBoard, loadGroupTab, loadMyTab, MyTab, myKey } from '../../lib/tabData';
import type { BoardRow } from '../../lib/types';
import { loadFeed } from '../../lib/feed';
import { displayName, useSession } from '../../lib/session';
import { color, font, mochi as mochiSize, radius, space, type } from '../../theme';
import { useHydrated } from '../../lib/useHydrated';
import { cardYear } from '../../lib/yearCard';
import { T } from '../../copy/my';
import { breakAnywhere } from '../../lib/fit';

/** 마이 — 시즌 누적을 가장 크게, 연말 예측으로 압박. 내 잔디(사진 벽 + 도장), 연속 달성·찌른·찔린 횟수 */
export default function My() {
  const { membership, profile, session } = useSession();
  const group = membership?.group;
  const key = group && session ? myKey(group.id, session.user.id) : null;
  const data = useCache<MyTab>(key);
  const stats = data?.stats ?? null;
  const weeks = data?.weeks ?? [];
  const photos = data?.photos ?? [];
  // 올해 영상이 지난주보다 몇 장 늘었나 = 이번 주에 올린 사진 수.
  // 지난주까지 한 장도 없었으면(처음 온 주) "지난주보다"가 어색해서 그냥 "내 영상 보기" (2026-12-12)
  const yearPhotos = photos.filter((p) => p.check_date.startsWith(checkDate().slice(0, 4)));
  const thisWeek = photosInWeek(yearPhotos, weekStart(checkDate()));
  const grew = thisWeek < yearPhotos.length ? thisWeek : 0;
  const urls = data?.urls ?? {};
  const [open, setOpen] = useState<string | null>(null);
  const avatar = useMemo(() => toAvatar(profile?.mochi), [profile?.mochi]);
  // 가장 최근 인증의 운동 (사진은 최근 것부터 온다)
  const recentExercise = photos.find((p) => p.exercise)?.exercise ?? null;

  // 저장된 게 있으면 바로 보여주고, 탭에 올 때마다 뒤에서 새로 받는다 (요청 1번)
  const load = useCallback(async () => {
    if (!group || !session) return;
    loadBoard(group.id).catch(() => undefined); // 내 시작일(연말 예상을 보여 줄지)
    await loadMyTab(group.id, session.user.id).catch(() => undefined);
  }, [group, session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const goal = stats?.season_goal ?? membership?.season_goal ?? 150;
  const count = stats?.season_count ?? 0;
  const projected = stats?.projected ?? 0;
  // 내 시작일(이번 주 보드에 있음)부터 14일이 안 됐으면 예상 대신 "아직 이르다" (하루 1번 → "연말 29회"가 뜨던 문제)
  const board = useCache<BoardRow[]>(group ? boardKey(group.id) : null);
  const start = board?.find((r) => r.is_me)?.start_date;
  const sinceStart = start ? Math.round((Date.parse(`${checkDate()}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) + 1 : null;
  const short = goal - projected;
  // 올해 남은 날(오늘 포함). 2주가 차기 전에 해가 끝나면 "연말 예상은 2주 뒤부터" 대신 남은 날과 남은 횟수 (2026-12-12)
  const today = checkDate();
  // 나의 1년 카드 링크: 12월엔 올해, 1월엔 작년 (날짜에 따라 바뀌어서 useHydrated 뒤에만, #418)
  const hydrated = useHydrated();
  const yearCardOf = hydrated ? cardYear(today) : null;
  const daysLeft = Math.round((Date.parse(`${today.slice(0, 4)}-12-31T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000) + 1;

  const viewerPhotos: ViewerPhoto[] = useMemo(
    () =>
      photos.map((p) => {
        const [, m, d] = p.check_date.split('-');
        const notes = [p.counted ? '' : T.photoOnly, p.date_verified ? '' : T.unverified].filter(Boolean);
        return {
          id: p.id,
          url: urls[p.photo_path],
          thumb: urls[thumbOf(p.photo_path)],
          title: `${Number(m)}월 ${Number(d)}일`,
          subtitle: notes.join(' · ') || undefined,
          canDelete: true,
          bonus: p.bonus,
          mochi: avatar,
          exercise: p.exercise,
          photoPublic: p.photo_public !== false,
          // 그날 인정된 단 한 장이면 지울 때 "횟수도 뺄까?"를 묻는다
          askCount: p.counted && !photos.some((o) => o.id !== p.id && o.check_date === p.check_date),
        };
      }),
    [photos, urls, avatar],
  );

  return (
    <Screen>
      <View style={styles.top}>
        {/* 긴 그룹 이름(최대 20자)도 잘리지 않게 두 줄까지 (2026-12-15) */}
        <Text style={[type.caption, { color: color.black, flexShrink: 1 }, breakAnywhere]} numberOfLines={2}>
          {displayName(profile)} · {group?.name}
        </Text>
        <Button variant="text" label={T.settings} onPress={() => router.push('/settings')} />
      </View>
      {/* 내 요정 카드 (사용자 결정 2026-12-11 A안): 내 벽 색 위에 최근 운동 모습. 누르면 꾸미기(요정·벽) */}
      <Pressable accessibilityRole="button" accessibilityLabel={`${T.mochi} ${T.mochiEdit}`} onPress={() => router.push('/mochi')} style={({ pressed }) => [styles.mochiCard, pressed && { opacity: 0.7 }]}>
        <View style={[styles.mochiWall, { backgroundColor: wallColor(avatar) }]}>
          <Mochi avatar={avatar} exercise={recentExercise} away={isAway(board?.find((r) => r.is_me)?.days_silent)} size={mochiSize.my} />
        </View>
        <View style={styles.mochiText}>
          <Text style={[type.rankName, { color: color.black }]}>{T.mochi}</Text>
          <Text style={type.caption}>{recentExercise ? T.mochiRecent(MT.exercise[recentExercise]) : T.mochiNone}</Text>
          <Text style={[font.bodyBold, styles.mochiEdit]}>{T.mochiEdit} ›</Text>
        </View>
      </Pressable>
      {!data ? <Text style={[type.caption, styles.loading]}>{T.loading}</Text> : null}
      {data ? (
      <>
      <Label>{T.seasonTotal(stats?.season_year ?? checkDate().slice(0, 4))}</Label>
      <Text style={[type.progress, styles.big]}>
        {count}
        <Text style={{ color: color.gray, fontSize: 56 }}>/{goal}</Text>
      </Text>
      <Text style={[type.sentence, { color: color.black }]}>
        {count === 0 ? (
          // 아직 한 번도 안 했으면 "연말 0회. N회 모자람" 대신 (막 시작한 사람에게 가혹해서, 2026-12-03)
          T.notStarted
        ) : sinceStart != null && sinceStart < 14 ? (
          daysLeft <= 14 - sinceStart ? (goal - count > 0 ? T.yearLeft(daysLeft, goal - count) : T.yearDone) : T.tooEarly(sinceStart)
        ) : (
          <>
            {T.paceBefore}<Text style={{ color: color.textRed }}>{T.times(projected)}</Text>{T.paceAfter}{' '}
            {short > 0 ? T.short(short) : T.over}
          </>
        )}
      </Text>
      {yearCardOf ? (
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/year')} style={styles.yearLink}>
          <Text style={[font.bodyBold, styles.yearLinkText]}>{T.yearCard(yearCardOf)}</Text>
        </Pressable>
      ) : null}
      <View style={styles.gapRule}><Rule /></View>

      <View style={styles.sectionHead}>
        <Label>{T.wall}</Label>
        {photos.length ? (
          <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/clip')}>
            <Text style={[type.caption, { color: color.black }]}>{grew > 0 ? T.clipGrew(grew) : T.clip}</Text>
          </Pressable>
        ) : null}
      </View>
      <MyWall
        weeks={weeks}
        days={data.days ?? []}
        photos={photos}
        urls={urls}
        joinedAt={membership?.joined_at}
        weeklyGoal={group?.weekly_goal ?? null}
        onPress={setOpen}
      />
      <Text style={[type.caption, styles.legend]}>{T.wallLegend}</Text>

      <View style={styles.stats}>
        <Stat value={T.weeks(stats?.streak_weeks ?? 0)} label={T.streak} />
        <Stat value={T.count(stats?.nudges_sent ?? 0)} label={T.sent} />
        <Stat value={T.count(stats?.nudges_received ?? 0)} label={T.received} />
      </View>
      </>
      ) : null}
      <PhotoViewer
        photos={viewerPhotos}
        startId={open}
        onClose={() => setOpen(null)}
        onDelete={async (v, keepCount) => {
          const p = photos.find((x) => x.id === v.id);
          if (!p) return;
          await deleteCheckin(p, keepCount);
          // 홈 숫자·그룹 사진·소식도 새로 (마이 탭은 아래 load)
          if (group) {
            loadBoard(group.id).catch(() => undefined);
            loadGroupTab(group.id).catch(() => undefined);
            loadFeed(group.id).catch(() => undefined);
          }
          // 지운 뒤에도 보기는 그대로 — 다음 사진이 그 자리에 온다. 마지막 한 장이었으면 저절로 닫힌다
          await load();
        }}
        onTogglePublic={async (v, makePublic) => {
          await setCheckinPhotoPublic(v.id, makePublic);
          if (group) loadGroupTab(group.id).catch(() => undefined);
          await load();
        }}
      />
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={{ ...font.display, fontSize: 32, lineHeight: 38, color: color.black }}>{value}</Text>
      <Text style={type.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(2) },
  mochiCard: { flexDirection: 'row', alignItems: 'center', gap: space(4), marginTop: space(2), marginBottom: space(2) },
  mochiWall: { borderRadius: radius.card, overflow: 'hidden' },
  mochiText: { flex: 1, gap: space(1) },
  mochiEdit: { fontSize: 15, color: color.black, paddingTop: space(1) },
  big: { color: color.black, paddingTop: space(1) },
  yearLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: space(1) },
  yearLinkText: { fontSize: 15, color: color.black },
  gapRule: { paddingVertical: space(4) },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: space(2) },
  legend: { paddingTop: space(2) },
  stats: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space(5), paddingBottom: space(8) },
  stat: { gap: 2 },
  loading: { paddingTop: space(5) },
});
