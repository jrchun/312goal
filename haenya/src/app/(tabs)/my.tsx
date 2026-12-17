import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { MyPhotos } from '../../components/MyPhotos';
import { PhotoViewer, ViewerPhoto } from '../../components/PhotoViewer';
import { Screen } from '../../components/Screen';
import { deleteCheckin, setCheckinPhotoPublic } from '../../lib/account';
import { Mochi } from '../../components/Mochi';
import { isAway, toAvatar, wallColor } from '../../lib/mochi';
import { photosInWeek } from '../../lib/clip';
import { checkDate, weekStart } from '../../lib/dates';
import { useCache } from '../../lib/cache';
import { thumbOf } from '../../lib/photos';
import { boardKey, loadBoard, loadGroupTab, loadMyTab, MyTab, myKey } from '../../lib/tabData';
import type { BoardRow } from '../../lib/types';
import { loadFeed } from '../../lib/feed';
import { displayName, isGuest, useSession } from '../../lib/session';
import { color, font, mochi as mochiSize, radius, space, type } from '../../theme';
import { useHydrated } from '../../lib/useHydrated';
import { cardYear } from '../../lib/yearCard';
import { T } from '../../copy/my';
import { breakAnywhere } from '../../lib/fit';

/**
 * 마이 (2026-12-15 A안): 위는 한 덩어리로 짧게 — 캐릭터(누르면 꾸미기) 옆에 올해 누적·연말 예상,
 * 연속 달성·찌른·찔린은 작은 칸 하나. 그 아래 내 사진 3칸 격자(최신순). 예전 내 잔디는 홈 잔디와 겹쳐서 뺐다.
 */
export default function My() {
  const sess = useSession();
  const { membership, profile, session } = sess;
  const group = membership?.group;
  const key = group && session ? myKey(group.id, session.user.id) : null;
  const data = useCache<MyTab>(key);
  const stats = data?.stats ?? null;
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
          // 내 사진 나만 보기를 켰으면 한 장씩 바꾸기는 뺀다 (2026-12-15)
          photoPublic: profile?.photos_private ? undefined : p.photo_public !== false,
          // 그날 인정된 단 한 장이면 지울 때 "횟수도 뺄까?"를 묻는다
          askCount: p.counted && !photos.some((o) => o.id !== p.id && o.check_date === p.check_date),
        };
      }),
    [photos, urls, avatar, profile?.photos_private],
  );

  return (
    <Screen>
      <View style={styles.top}>
        {/* 긴 그룹 이름(최대 20자)도 잘리지 않게 두 줄까지 (2026-12-15) */}
        <Text style={[type.caption, { color: color.black, flexShrink: 1 }, breakAnywhere]} numberOfLines={2}>
          {/* 이름 전 손님은 이름 없이, 그룹에 나 혼자면 그룹 이름 없이(화면에선 "그룹 없음") — 2026-12-17 */}
          {[isGuest(sess) ? '' : displayName(profile), board && board.length > 1 ? group?.name : ''].filter(Boolean).join(' · ')}
        </Text>
        <Button variant="text" label={T.settings} onPress={() => router.push('/settings')} />
      </View>
      {/* 캐릭터(누르면 꾸미기) + 올해 누적을 한 줄에 (사진이 첫 화면에 보이게 위를 줄였다) */}
      <View style={styles.hero}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${T.mochi} ${T.mochiEdit}`} onPress={() => router.push('/mochi')} style={({ pressed }) => [styles.mochiWall, { backgroundColor: wallColor(avatar) }, pressed && { opacity: 0.7 }]}>
          <Mochi avatar={avatar} exercise={recentExercise} away={isAway(board?.find((r) => r.is_me)?.days_silent)} size={mochiSize.my} />
        </Pressable>
        <View style={styles.heroText}>
          <Text style={type.caption}>{T.seasonTotal(stats?.season_year ?? checkDate().slice(0, 4))}</Text>
          <Text style={[styles.big, { color: color.black }]}>
            {data ? count : '-'}
            <Text style={styles.bigGoal}>/{goal}</Text>
          </Text>
          {data ? (
            <Text style={[styles.pace, { color: color.black }]}>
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
          ) : null}
          {/* 나의 1년 카드 링크: 12월엔 올해, 1월엔 작년 */}
          {yearCardOf ? (
            <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/year')} style={styles.yearLink}>
              <Text style={[font.bodyBold, styles.yearLinkText]}>{T.yearCard(yearCardOf)}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {!data ? <Text style={[type.caption, styles.loading]}>{T.loading}</Text> : null}
      {data ? (
      <>
      <View style={styles.stats}>
        <Stat value={T.weeks(stats?.streak_weeks ?? 0)} label={T.streak} />
        <Stat value={T.count(stats?.nudges_sent ?? 0)} label={T.sent} />
        <Stat value={T.count(stats?.nudges_received ?? 0)} label={T.received} />
      </View>

      <View style={styles.sectionHead}>
        <Text style={[type.label, { color: color.black }]}>{T.photos(photos.length)}</Text>
        {photos.length ? (
          <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/clip')}>
            <Text style={[type.caption, { color: color.black }]}>{grew > 0 ? T.clipGrew(grew) : T.clip}</Text>
          </Pressable>
        ) : null}
      </View>
      <MyPhotos photos={photos} urls={urls} onPress={setOpen} />
      <View style={{ height: space(6) }} />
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
      <Text style={styles.statValue}>{value}</Text>
      <Text style={type.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(2) },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space(4), paddingTop: space(1) },
  mochiWall: { borderRadius: radius.card, overflow: 'hidden' },
  heroText: { flex: 1, gap: 2 },
  big: { ...font.display, fontSize: 44, lineHeight: 50 },
  bigGoal: { color: color.gray, fontSize: 28 },
  pace: { ...font.bodySemi, fontSize: 14, lineHeight: 20 },
  stats: { flexDirection: 'row', backgroundColor: color.surface, borderRadius: radius.button, marginTop: space(3) },
  stat: { flex: 1, paddingVertical: space(2), paddingHorizontal: space(3) },
  statValue: { ...font.display, fontSize: 20, lineHeight: 26, color: color.black },
  yearLink: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  yearLinkText: { fontSize: 14, color: color.black },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(4), paddingBottom: space(2) },
  loading: { paddingTop: space(5) },
});
