import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { saveMochi } from '../lib/account';
import { errorMessage } from '../lib/errors';
import { type Avatar, AVATAR_OPTIONS, EXERCISES, randomAvatar, toAvatar } from '../lib/mochi';
import { MOCHI_INTRO_PREF } from '../lib/mochiIntro';
import { setPref } from '../lib/prefs';
import { nextRoute, useSession } from '../lib/session';
import { loadGroupTab } from '../lib/tabData';
import { IS_TOSS } from '../lib/target';
import { useScreenFocused } from '../lib/useScreenFocused';
import { useHydrated } from '../lib/useHydrated';
import { color, font, layout, radius, space, type } from '../theme';
import { T } from '../copy/mochi';

/**
 * 내 요정 꾸미기 (C안, 사용자 확정 2026-12-08): 도트 캐릭터.
 *  - 위: 서 있는 캐릭터(120px 그림을 정확히 2배) + 왼쪽 위 셔플 버튼(아무거나)
 *  - 가운데: 피부색 / 머리 모양 / 머리 색 — 둥근 알약 칸 양쪽 화살표로 바꾼다
 *  - 아래: 운동 4가지 모습이 한 바닥 위에 나란히(원래 크기 1배, 모두 같은 폭 104로 잘라 같은 폭 칸 4개 가운데에)
 *  - 닫기: 웹은 제목 오른쪽 ✕(홈 화면에 추가한 앱엔 브라우저 뒤로가 없고, 안 바꾸면 저장이 꺼져 있어서 필요).
 *    토스판은 토스 위쪽 바에 뒤로·닫기가 있어 없음(자체 뒤로 버튼은 검수 반려 항목).
 * 캐릭터 이름은 "했나요정"(화면 문장에선 "요정"). 코드 이름은 mochi 그대로.
 * `?first=1`: 처음 한 번 만들기(가입 직후 `next=/onboarding`, 이미 쓰던 사람은 홈에서 한 번 띄움). 이때는 [나중에].
 */
type Key = keyof Avatar;
const ROWS: Key[] = ['skin', 'hair', 'hairColor'];
const STAGE = 240; // 도트 120칸 × 2

export default function MochiScreen() {
  const s = useSession();
  const params = useLocalSearchParams<{ first?: string; next?: string }>();
  const first = useHydrated() && params.first === '1'; // 정적 HTML과 첫 화면을 맞춘다(lib/useHydrated)
  const focused = useScreenFocused();
  const saved = useMemo(() => toAvatar(s.profile?.mochi), [s.profile?.mochi]);
  const [a, setAvatar] = useState<Avatar>(saved);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  // 주소로 바로 들어오면 프로필이 화면보다 늦게 온다 → 아직 안 건드렸으면 저장된 요정으로 맞춘다
  useEffect(() => {
    if (!touched) setAvatar(saved);
  }, [saved, touched]);
  const setA = (next: Avatar | ((v: Avatar) => Avatar)) => {
    setTouched(true);
    setAvatar(next);
  };
  const [error, setError] = useState('');

  if (focused && !s.loading && !s.session) return <Redirect href={nextRoute(s) as never} />;

  const changed = ROWS.some((k) => a[k] !== saved[k]);
  const step = (k: Key, d: number) => {
    const list = AVATAR_OPTIONS[k];
    const i = list.findIndex((o) => o.id === a[k]);
    setA((v) => ({ ...v, [k]: list[(i + d + list.length) % list.length].id }));
  };
  const close = () => {
    if (first) setPref(MOCHI_INTRO_PREF, '1');
    if (first && params.next) router.replace(params.next as never);
    else if (router.canGoBack()) router.back();
    else router.replace(first ? '/home' : '/my');
  };

  const save = async () => {
    const uid = s.session?.user.id;
    if (!uid) return;
    setBusy(true);
    setError('');
    try {
      await saveMochi(uid, a);
      await s.refresh();
      const gid = s.membership?.group.id;
      if (gid) loadGroupTab(gid).catch(() => undefined);
      close();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const footer = (
    <>
      <Notice tone="error">{error}</Notice>
      <Button label={first ? T.firstSave : T.save} onPress={save} busy={busy} disabled={!first && !changed} />
      {first ? <Button variant="text" label={T.later} onPress={close} /> : null}
    </>
  );
  return (
    <Screen footer={footer}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{first ? T.firstTitle : T.title}</Text>
        {/* 토스판은 토스 위쪽 바에 뒤로·닫기가 있어서 자체 닫기를 두지 않는다. 처음 만들기는 [나중에]가 대신한다 */}
        {IS_TOSS || first ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={T.close} hitSlop={8} onPress={close} style={styles.x}>
            <Text style={styles.xText}>✕</Text>
          </Pressable>
        )}
      </View>
      <Rule />
      {first ? <Text style={[type.sentence, styles.firstLine]}>{T.firstLine}</Text> : null}

      <View style={styles.stage}>
        <Mochi avatar={a} size={STAGE} />
        <Pressable accessibilityRole="button" accessibilityLabel={T.random} onPress={() => setA(randomAvatar())} style={({ pressed }) => [styles.shuffle, pressed && styles.pressed]}>
          <ShuffleIcon />
        </Pressable>
      </View>

      {ROWS.map((k) => {
        const cur = AVATAR_OPTIONS[k].find((o) => o.id === a[k]) ?? AVATAR_OPTIONS[k][0];
        return (
          <View key={k} style={styles.row}>
            <Text style={[type.label, styles.rowLabel]}>{T[k]}</Text>
            <View style={styles.pill}>
              <Pressable accessibilityRole="button" accessibilityLabel={T.prev(T[k])} onPress={() => step(k, -1)} style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
                <Chevron dir="left" />
              </Pressable>
              <View style={styles.value} accessibilityLiveRegion="polite">
                {cur.swatch ? <View style={[styles.swatch, { backgroundColor: cur.swatch }]} /> : null}
                <Text style={styles.valueText} numberOfLines={1}>{cur.label}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={T.next(T[k])} onPress={() => step(k, 1)} style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
                <Chevron dir="right" />
              </Pressable>
            </View>
          </View>
        );
      })}

      <View style={styles.lineup}>
        <Text style={[type.label, styles.lineupTitle]}>{T.preview}</Text>
        <View style={styles.floor}>
          {/* 바닥 줄: 4명이 같은 바닥 위에 선다(그림 높이 120 바로 아래) */}
          <View style={styles.floorLine} />
          {EXERCISES.map((e) => (
            <View key={e} style={styles.slot}>
              <Mochi avatar={a} exercise={e} size={120} crop="row" />
              <Text style={styles.name}>{T.exercise[e]}</Text>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

/** 화살표 (웹·토스는 SVG, 앱은 글자) */
function Chevron({ dir }: { dir: 'left' | 'right' }) {
  if (Platform.OS !== 'web') return <Text style={styles.xText}>{dir === 'left' ? '‹' : '›'}</Text>;
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color.black} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

/** 셔플(엇갈린 두 화살표) */
function ShuffleIcon() {
  if (Platform.OS !== 'web') return <Text style={styles.xText}>?</Text>;
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color.black} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 4.8c1.1 1.6 2.3 2.6 4.3 2.6H21" />
      <path d="M3 17h3.5c1.4 0 2.4-.5 3.2-1.3M14.3 8.3c.8-.8 1.8-1.3 3.2-1.3H21" />
      <path d="M18 4l3 3-3 3M18 14l3 3-3 3" />
    </svg>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space(5), paddingBottom: space(2) },
  title: { ...type.rankName, fontSize: 40, lineHeight: 44, color: color.black },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  xText: { ...font.bodyBold, fontSize: 20, color: color.black },
  firstLine: { color: color.black, paddingTop: space(3) },
  stage: { alignItems: 'center', justifyContent: 'flex-end', paddingTop: space(2), paddingBottom: space(1) },
  shuffle: {
    position: 'absolute', left: 0, top: space(3),
    width: layout.minTouch, height: layout.minTouch, borderRadius: layout.minTouch / 2,
    backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), marginTop: space(2) },
  rowLabel: { width: 64, color: color.bodyGray },
  pill: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 26, backgroundColor: color.surface },
  arrow: { width: layout.minTouch, height: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2) },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: color.checkLine },
  valueText: { ...font.bodyBold, fontSize: 16, color: color.black },
  lineup: { marginTop: space(3), marginBottom: space(1), paddingTop: space(3.5), backgroundColor: color.surface, borderRadius: radius.card, overflow: 'hidden' },
  lineupTitle: { color: color.black, paddingHorizontal: space(4) },
  // 칸 4개는 같은 폭(약 81). 그림(104)이 칸보다 넓어 양옆으로 투명한 여백이 겹치지만 몸 사이 간격은 같다. 양끝 여백 12 = 근력 바벨이 안 잘리는 최소
  floor: { flexDirection: 'row', marginTop: space(1), paddingHorizontal: space(3), paddingBottom: space(3) },
  floorLine: { position: 'absolute', left: 0, right: 0, top: 120, height: 6, backgroundColor: color.line },
  slot: { flex: 1, alignItems: 'center' },
  name: { ...font.bodySemi, fontSize: 12, color: color.black, marginTop: 6 + space(2) },
});
