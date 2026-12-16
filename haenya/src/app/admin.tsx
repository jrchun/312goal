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
type FunnelRow = { view: number; start: number; login: number; signup: number; checkin: number; restore: number };
type Funnel = { total: FunnelRow; by_src: (FunnelRow & { src: string })[]; daily: { d: string; n: number }[] };
const STEPS: [keyof FunnelRow, string][] = [['view', '페이지 봄'], ['start', '시작 누름'], ['login', '이름 화면'], ['signup', '가입 끝'], ['checkin', '첫 인증']];
type Data = { today: string; summary: Summary; daily: Day[]; members: Member[] };

const md = (d: string | null) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '-');

export default function Admin() {
  const s = useSession();
  const hydrated = useHydrated();
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'denied' | 'error'>('loading');
  const [funnel, setFunnel] = useState<Funnel | null>(null);
  const [fPage, setFPage] = useState<'home' | '2027'>('home');
  const [filter, setFilter] = useState<'web' | 'stopped' | 'nopush' | 'all'>('web');
  const uid = s.session?.user.id;

  const load = useCallback(async () => {
    setState('loading');
    const { data: d, error } = await supabase.rpc('admin_dashboard');
    if (error) setState(error.message.includes('NOT_ADMIN') ? 'denied' : 'error');
    else { setData(d as Data); setState('ok'); }
  }, []);

  // 페이지 이탈 (2026-12-16: /2027, 같은 날 첫 화면도). 실패해도 위 숫자는 그대로 보인다
  const loadFunnel = useCallback(async (page: string) => {
    setFunnel(null);
    const { data: f } = await supabase.rpc('admin_funnel', { p_page: page, p_days: 30 });
    setFunnel((f as Funnel) ?? null);
  }, []);
  useEffect(() => {
    if (state === 'ok') loadFunnel(fPage);
  }, [state, fPage, loadFunnel]);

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
      <Section title="들어온 사람이 어디서 떠나나 · 최근 30일 · 처음 온 사람" />
      <View style={styles.tabs}>
        <Chip on={fPage === 'home'} label="첫 화면 /" onPress={() => setFPage('home')} />
        <Chip on={fPage === '2027'} label="홍보 /2027" onPress={() => setFPage('2027')} />
      </View>
      {funnel ? <FunnelView f={funnel} /> : <Text style={[type.caption, styles.note]}>불러오는 중.</Text>}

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

/** 단계마다 몇 명 남았나(막대 = 페이지 본 사람 대비), 그 아래 어디서 왔나별 */
function FunnelView({ f }: { f: Funnel }) {
  const t = f.total;
  const base = Math.max(1, t.view);
  return (
    <View style={styles.chart}>
      {STEPS.map(([k, label], i) => {
        const prev = i === 0 ? t.view : t[STEPS[i - 1][0]];
        const lost = i === 0 ? 0 : prev - t[k];
        return (
          <View key={k} style={styles.fRow}>
            <Text style={styles.fLabel}>{label}</Text>
            <View style={styles.fTrack}>
              <View style={[styles.fBar, { width: `${(t[k] / base) * 100}%` }]} />
            </View>
            <Text style={styles.fNum}>{t[k]}</Text>
            <Text style={[styles.fLost, lost > 0 && { color: color.textRed }]}>{i === 0 ? '' : lost > 0 ? `-${lost}` : ''}</Text>
          </View>
        );
      })}
      <Text style={[type.caption, styles.note]}>빨간 숫자 = 앞 단계에서 떠난 사람. "나 이미 있어" 누름 {t.restore}. 이미 회원인 사람은 뺌.</Text>
      {f.by_src.length ? (
        <>
          <View style={[styles.fSrc, styles.fHead]}>
            <Text style={[styles.fSrcName, styles.sub]}>어디서</Text>
            {STEPS.map(([k, label]) => (
              <Text key={k} style={[styles.fSrcNum, styles.sub]}>{label.split(' ')[0]}</Text>
            ))}
          </View>
          {f.by_src.map((r) => (
            <View key={r.src} style={styles.fSrc}>
              <Text style={styles.fSrcName} numberOfLines={1}>{r.src}</Text>
              {STEPS.map(([k]) => (
                <Text key={k} style={styles.fSrcNum}>{r[k]}</Text>
              ))}
            </View>
          ))}
          <Text style={[type.caption, styles.note]}>출처: 주소 뒤 ?from=threads 처럼 붙이면 그 이름(가장 정확). 없으면 쓰레드·인스타·카톡 앱 안에서 열었는지(어느 앱인지 모르면 inapp), 그다음 들어오기 전 사이트. 모르면 direct.</Text>
        </>
      ) : (
        <Text style={[type.caption, styles.note]}>아직 들어온 사람이 없다.</Text>
      )}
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
  fRow: { flexDirection: 'row', alignItems: 'center', gap: space(2), height: space(7) },
  fLabel: { ...font.bodySemi, fontSize: 13, color: color.black, width: 64 },
  fTrack: { flex: 1, height: space(3), backgroundColor: color.surface, borderRadius: radius.check, overflow: 'hidden' },
  fBar: { height: '100%', backgroundColor: color.black },
  fNum: { ...font.bodyBold, fontSize: 14, color: color.black, width: 36, textAlign: 'right' },
  fLost: { ...font.body, fontSize: 12, color: color.bodyGray, width: 32, textAlign: 'right' },
  fSrc: { flexDirection: 'row', alignItems: 'center', paddingVertical: space(2), borderBottomWidth: 1, borderBottomColor: color.line },
  fHead: { marginTop: space(3) },
  fSrcName: { ...font.bodySemi, fontSize: 13, color: color.black, flex: 1 },
  fSrcNum: { ...font.body, fontSize: 13, color: color.black, width: 44, textAlign: 'right' },
});
