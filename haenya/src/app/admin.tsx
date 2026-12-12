import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { supabase } from '../lib/supabase';
import { IS_TOSS } from '../lib/target';
import { useSession } from '../lib/session';
import { useHydrated } from '../lib/useHydrated';
import { color, font, radius, space, type } from '../theme';

/**
 * 운영자 대시보드 (사용자 요청 2026-12-07). 웹 /admin, admins 표에 있는 계정만.
 * 한 문장: "회원들이 지금 하고 있냐?"
 * 숫자는 DB admin_dashboard() 한 번으로 받는다(관리자가 아니면 DB가 거절). 운영자 전용이라 문구는 copy 파일로 빼지 않았다.
 */

type Summary = {
  users: number; unfinished: number; toss: number; web: number; moved: number; moved_week: number; push_on: number; placeholders: number; groups: number;
  new_today: number; new_week: number; checked_today: number; checked_week: number; goal_done_week: number;
  stopped_7: number; nudges_week: number; invites_week: number; joins_week: number;
};
type Day = { d: string; signups: number; checkins: number; nudges: number; invites: number };
type Member = {
  name: string; group: string | null; toss: boolean; placeholder: boolean; unfinished: boolean; moved: string | null; push: string | null; joined: string;
  last_check: string | null; last_seen: string | null; idle_days: number; year: number; week: number; weekly_goal: number | null;
};
type Data = { today: string; summary: Summary; daily: Day[]; members: Member[] };

const md = (d: string | null) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '-');

export default function Admin() {
  const s = useSession();
  const hydrated = useHydrated();
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'denied' | 'error'>('loading');
  const [filter, setFilter] = useState<'web' | 'stopped' | 'nopush' | 'all'>('web');
  const uid = s.session?.user.id;

  const load = useCallback(async () => {
    setState('loading');
    const { data: d, error } = await supabase.rpc('admin_dashboard');
    if (error) setState(error.message.includes('NOT_ADMIN') ? 'denied' : 'error');
    else { setData(d as Data); setState('ok'); }
  }, []);

  useEffect(() => {
    if (hydrated && !s.loading && uid) load();
  }, [hydrated, s.loading, uid, load]);

  if (IS_TOSS) return <Redirect href="/" />;
  if (!hydrated || s.loading) return <Msg text="불러오는 중." />;
  if (!uid || state === 'denied') return <Msg text="없는 화면이다." />;
  if (state === 'error') return <Msg text="못 읽었다. 새로고침해 봐." />;
  if (!data) return <Msg text="불러오는 중." />;

  const sm = data.summary;
  const real = data.members.filter((m) => !m.placeholder && !m.unfinished);
  const webOnly = real.filter((m) => !m.toss);
  // 토스 사용자 중 찌르기 알림을 안 켠 사람 (웹만 쓰는 사람은 알림을 못 받는다)
  const noPush = real.filter((m) => m.toss && !m.push);
  const list = filter === 'web' ? webOnly : filter === 'stopped' ? real.filter((m) => m.group && m.idle_days >= 7) : filter === 'nopush' ? noPush : data.members;

  return (
    <Screen>
      <View style={styles.top}>
        <Text style={type.label}>운영자 · {md(data.today)} 기준</Text>
        <Pressable onPress={load} hitSlop={12}><Text style={[type.label, styles.link]}>새로고침 →</Text></Pressable>
      </View>
      <Text style={[type.headline, styles.headline]}>{sm.users}명</Text>
      <Text style={type.caption}>웹만 {sm.web} · 토스 {sm.toss}(웹에서 옮김 {sm.moved}) · 그룹 {sm.groups}{sm.placeholders ? ` · 아직 안 온 자리 ${sm.placeholders}` : ''}{sm.unfinished ? ` · 가입 중간에 멈춤 ${sm.unfinished}` : ''}</Text>
      {/* 시제품(사용자 요청 2026-12-12): 올해 우리 그룹 사진을 한 영상으로. 공개 사진 + 내 사진만(숨긴 남의 사진은 빠짐) */}
      <View style={styles.links}>
        <Pressable onPress={() => router.push('/clip?group=1')} hitSlop={12}><Text style={[type.label, styles.link]}>그룹 사진 영상 (시제품) →</Text></Pressable>
        <Pressable onPress={() => router.push('/year')} hitSlop={12}><Text style={[type.label, styles.link]}>나의 1년 카드 →</Text></Pressable>
      </View>

      <Rule />
      <Section title="오늘 · 이번 주" />
      <View style={styles.grid}>
        <Tile label="오늘 인증한 사람" value={sm.checked_today} strong />
        <Tile label="이번 주 인증한 사람" value={sm.checked_week} />
        <Tile label="이번 주 목표 채움" value={sm.goal_done_week} />
        <Tile label="7일 넘게 멈춤" value={sm.stopped_7} />
        <Tile label="새로 온 사람 (오늘/주)" value={`${sm.new_today} / ${sm.new_week}`} />
        <Tile label="이번 주 합류" value={sm.joins_week} />
        <Tile label="이번 주 찌르기" value={sm.nudges_week} />
        <Tile label="이번 주 초대장" value={sm.invites_week} />
        <Tile label="아직 웹만 쓰는 사람" value={sm.web} strong />
        <Tile label="토스로 옮김 (전체/이번 주)" value={`${sm.moved} / ${sm.moved_week}`} />
        <Tile label="찌르기 알림 켬 (토스 중)" value={`${sm.push_on} / ${sm.toss}`} />
      </View>

      <Rule />
      <Section title="최근 30일 인증" />
      <Bars days={data.daily} pick="checkins" />
      <Section title="최근 30일 가입" />
      <Bars days={data.daily} pick="signups" />
      <Section title="최근 30일 찌르기 · 초대장" />
      <Bars days={data.daily} pick="nudges" />
      <Bars days={data.daily} pick="invites" muted />
      <Text style={[type.caption, styles.note]}>위 진한 막대 = 찌르기, 아래 연한 막대 = 초대장</Text>

      <Rule />
      <View style={styles.tabs}>
        <Chip on={filter === 'web'} label={`토스 안 옮김 ${webOnly.length}`} onPress={() => setFilter('web')} />
        <Chip on={filter === 'stopped'} label={`멈춘 사람 ${sm.stopped_7}`} onPress={() => setFilter('stopped')} />
        <Chip on={filter === 'nopush'} label={`알림 안 켬 ${noPush.length}`} onPress={() => setFilter('nopush')} />
        <Chip on={filter === 'all'} label={`전체 ${data.members.length}`} onPress={() => setFilter('all')} />
      </View>
      <Text style={[type.caption, styles.note]}>마지막 인증이 오래된 순. 7일 넘게 인증이 없으면 빨강.</Text>
      {list.length === 0 ? <Text style={[type.sentence, styles.empty]}>{filter === 'web' ? '다 옮겼다.' : filter === 'nopush' ? '토스 사용자 모두 알림 켰다.' : '멈춘 사람 없다.'}</Text> : null}
      {list.map((m, i) => <MemberRow key={i} m={m} />)}
      <View style={{ height: space(10) }} />
    </Screen>
  );
}

function Msg({ text }: { text: string }) {
  return (
    <Screen>
      <Text style={[type.sentence, styles.empty]}>{text}</Text>
    </Screen>
  );
}

function Section({ title }: { title: string }) {
  return <Text style={[type.label, styles.section]}>{title}</Text>;
}

function Tile({ label, value, strong }: { label: string; value: number | string; strong?: boolean }) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.tileValue, strong && { color: color.red }]}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function Bars({ days, pick, muted }: { days: Day[]; pick: 'checkins' | 'signups' | 'nudges' | 'invites'; muted?: boolean }) {
  const max = Math.max(1, ...days.map((d) => d[pick]));
  const total = days.reduce((a, d) => a + d[pick], 0);
  const last = days[days.length - 1];
  return (
    <View style={styles.chart}>
      <View style={styles.bars}>
        {days.map((d) => (
          <View key={d.d} style={styles.barCol}>
            <View style={[styles.bar, { height: `${(d[pick] / max) * 100}%`, backgroundColor: muted ? color.gray : color.black }]} />
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisText}>{md(days[0]?.d ?? null)}</Text>
        <Text style={styles.axisText}>30일 합계 {total} · 가장 많은 날 {max === 1 && total === 0 ? 0 : max} · 오늘 {last?.[pick] ?? 0}</Text>
        <Text style={styles.axisText}>{md(last?.d ?? null)}</Text>
      </View>
    </View>
  );
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[type.tab, { color: on ? color.cream : color.bodyGray }]}>{label}</Text>
    </Pressable>
  );
}

function MemberRow({ m }: { m: Member }) {
  const stopped = !!m.group && m.idle_days >= 7;
  const right = m.placeholder
    ? '아직 안 옴'
    : m.unfinished
      ? '가입 중간에 멈춤'
    : m.last_check == null
      ? `인증 없음 · ${m.idle_days}일째`
      : m.idle_days === 0 ? '오늘 했다' : `${m.idle_days}일째 무소식`;
  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <Text style={styles.name} numberOfLines={1}>{m.name}<Text style={styles.sub}>  {m.group ?? '그룹 없음'}</Text></Text>
        <Text style={[styles.right, stopped && { color: color.textRed }]}>{right}</Text>
      </View>
      <Text style={styles.sub}>
        {m.moved ? `웹→토스 옮김 ${md(m.moved)}` : m.toss ? '토스' : '웹만(안 옮김)'}{m.toss ? (m.push ? ` · 알림 켬 ${md(m.push)}` : ' · 알림 안 켬') : ''} · 가입 {md(m.joined)} · 마지막 인증 {md(m.last_check)} · 접속 {md(m.last_seen)} · 올해 {m.year}번 · 이번 주 {m.week}{m.weekly_goal ? `/${m.weekly_goal}` : '번'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(4) },
  link: { color: color.bodyGray },
  links: { flexDirection: 'row', gap: space(5), paddingTop: space(3) },
  headline: { color: color.black, marginTop: space(3) },
  section: { color: color.bodyGray, marginTop: space(2), marginBottom: space(2) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  tile: { width: '48.5%', backgroundColor: color.surface, borderRadius: radius.check * 2, padding: space(3), gap: space(1) },
  tileValue: { ...font.display, fontSize: 32, lineHeight: 36, color: color.black },
  tileLabel: { ...font.bodySemi, fontSize: 12, color: color.bodyGray },
  chart: { marginBottom: space(3) },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: space(16), gap: 2 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', minHeight: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space(1) },
  axisText: { ...font.body, fontSize: 11, color: color.bodyGray },
  note: { marginBottom: space(2) },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginBottom: space(2) },
  chip: { paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: radius.button, backgroundColor: color.surface },
  chipOn: { backgroundColor: color.black },
  empty: { color: color.bodyGray, marginTop: space(6) },
  row: { paddingVertical: space(3), borderBottomWidth: 1, borderBottomColor: color.line, gap: space(1) },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space(2) },
  name: { ...font.bodyBold, fontSize: 16, color: color.black, flexShrink: 1 },
  right: { ...font.bodyBold, fontSize: 13, color: color.black },
  sub: { ...font.body, fontSize: 12, color: color.bodyGray },
});
