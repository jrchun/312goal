import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Label } from '../../components/Form';
import { PhotoGrid } from '../../components/PhotoGrid';
import { PhotoViewer, ViewerPhoto } from '../../components/PhotoViewer';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { deleteCheckin } from '../../lib/account';
import { checkDate, weekStart } from '../../lib/dates';
import { useCache } from '../../lib/cache';
import { thumbOf } from '../../lib/photos';
import { loadBoard, loadGroupTab, loadMyTab, MyTab, myKey } from '../../lib/tabData';
import { loadFeed } from '../../lib/feed';
import { displayName, useSession } from '../../lib/session';
import { color, font, line, space, type } from '../../theme';
import { T } from '../../copy/my';

/** 마이 — 시즌 누적을 가장 크게, 연말 예측으로 압박. 52주 칸, 찌른·찔린 횟수, 내 인증샷 */
export default function My() {
  const { membership, profile, session } = useSession();
  const group = membership?.group;
  const key = group && session ? myKey(group.id, session.user.id) : null;
  const data = useCache<MyTab>(key);
  const stats = data?.stats ?? null;
  const weeks = data?.weeks ?? [];
  const photos = data?.photos ?? [];
  const urls = data?.urls ?? {};
  const [open, setOpen] = useState<string | null>(null);

  // 저장된 게 있으면 바로 보여주고, 탭에 올 때마다 뒤에서 새로 받는다 (요청 1번)
  const load = useCallback(async () => {
    if (!group || !session) return;
    await loadMyTab(group.id, session.user.id).catch(() => undefined);
  }, [group, session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // 52칸: 올해 주 + 남은 주(빈칸). 가입 전 주는 흐리게
  const cells = useMemo(() => {
    const joinedWeek = membership ? weekStart(checkDate(new Date(membership.joined_at))) : '';
    const out: { key: string; state: 'done' | 'miss' | 'current' | 'before' | 'future' }[] = weeks.map((w) => ({
      key: w.week,
      state: w.is_current ? 'current' : w.week < joinedWeek ? 'before' : w.achieved ? 'done' : 'miss',
    }));
    while (out.length < 52) out.push({ key: `f${out.length}`, state: 'future' });
    return out.slice(0, 53);
  }, [weeks, membership]);

  const goal = stats?.season_goal ?? membership?.season_goal ?? 150;
  const count = stats?.season_count ?? 0;
  const projected = stats?.projected ?? 0;
  const short = goal - projected;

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
          // 그날 인정된 단 한 장이면 지울 때 "횟수도 뺄까?"를 묻는다
          askCount: p.counted && !photos.some((o) => o.id !== p.id && o.check_date === p.check_date),
        };
      }),
    [photos, urls],
  );

  return (
    <Screen>
      <View style={styles.top}>
        <Text style={[type.caption, { color: color.black }]} numberOfLines={1}>
          {displayName(profile)} · {group?.name}
        </Text>
        <View style={styles.links}>
          <Button variant="text" label={T.settings} onPress={() => router.push('/settings')} />
        </View>
      </View>
      {!data ? <Text style={[type.caption, styles.loading]}>{T.loading}</Text> : null}
      {data ? (
      <>
      <Label>{T.seasonTotal(stats?.season_year ?? checkDate().slice(0, 4))}</Label>
      <Text style={[type.progress, styles.big]}>
        {count}
        <Text style={{ color: color.gray, fontSize: 56 }}>/{goal}</Text>
      </Text>
      <Text style={[type.sentence, { color: color.black }]}>
        {T.paceBefore}<Text style={{ color: color.textRed }}>{T.times(projected)}</Text>{T.paceAfter}{' '}
        {short > 0 ? T.short(short) : T.over}
      </Text>
      <View style={styles.gapRule}><Rule /></View>

      <View style={styles.sectionHead}>
        <Label>{T.weeks52}</Label>
        <Text style={type.caption}>{T.legend}</Text>
      </View>
      <View style={styles.weeks}>
        {cells.map((c) => (
          <View
            key={c.key}
            style={[
              styles.cell,
              c.state === 'done' && { backgroundColor: color.black },
              c.state === 'current' && { borderColor: color.red, backgroundColor: color.highlight },
              (c.state === 'before' || c.state === 'future') && { borderColor: color.gray },
            ]}
          />
        ))}
      </View>

      <View style={styles.stats}>
        <Stat value={T.weeks(stats?.streak_weeks ?? 0)} label={T.streak} />
        <Stat value={T.count(stats?.nudges_sent ?? 0)} label={T.sent} />
        <Stat value={T.count(stats?.nudges_received ?? 0)} label={T.received} />
      </View>
      <Rule weight="row" />

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Label>{T.myPhotos}</Label>
          {photos.length ? (
            <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/clip')}>
              <Text style={[type.caption, { color: color.black }]}>{T.clip}</Text>
            </Pressable>
          ) : null}
        </View>
        {photos.length ? (
          <PhotoGrid
            cols={4}
            items={photos.map((p) => ({ id: p.id, url: urls[p.photo_path], thumb: urls[thumbOf(p.photo_path)], unverified: !p.date_verified, bonus: p.bonus }))}
            onPress={setOpen}
          />
        ) : (
          <Text style={[type.sentence, { color: color.black }]}>{T.noPhotos}</Text>
        )}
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
  links: { flexDirection: 'row', gap: space(4) },
  big: { color: color.black, paddingTop: space(1) },
  gapRule: { paddingVertical: space(4) },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: space(2) },
  weeks: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: { width: `${(100 - (12 * 4 * 100) / 350) / 13}%`, aspectRatio: 1, borderWidth: line.row, borderColor: color.black },
  stats: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space(5) },
  stat: { gap: 2 },
  section: { gap: space(1), paddingTop: space(5), paddingBottom: space(6) },
  loading: { paddingTop: space(5) },
});
