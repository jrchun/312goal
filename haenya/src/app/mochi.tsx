import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { saveMochi } from '../lib/account';
import { errorMessage } from '../lib/errors';
import { type Avatar, AVATAR_OPTIONS, EXERCISES, randomAvatar, toAvatar, wallColor } from '../lib/mochi';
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
 *  - 서 있는 캐릭터 뒤 둥근 칸 = 내 벽(바탕색, 2026-12-11). 내 정보 맨 위 카드와 숨긴 사진 칸에 이 색이 깔린다
 *  - 그림 칸 오른쪽 위 = 내 벽 버튼(지금 색 동그라미, 누를 때마다 다음 색)
 *  - 가운데: 피부색 / 머리 모양 / 머리 색 — 둥근 알약 칸 양쪽 화살표로 바꾼다
 *  - 아래: 운동 4가지 모습이 한 바닥 위에 나란히(원래 크기 1배, 모두 같은 폭 104로 잘라 같은 폭 칸 4개 가운데에)
 *  - 닫기: 웹은 제목 오른쪽 ✕(홈 화면에 추가한 앱엔 브라우저 뒤로가 없고, 안 바꾸면 저장이 꺼져 있어서 필요).
 *    토스판은 토스 위쪽 바에 뒤로·닫기가 있어 없음(자체 뒤로 버튼은 검수 반려 항목).
 * 캐릭터 이름은 "했나요정"(화면 문장에선 "요정"). 코드 이름은 mochi 그대로.
 * `?first=1`: 처음 한 번 만들기(가입 직후 `next=/onboarding`, 이미 쓰던 사람은 홈에서 한 번 띄움). 이때는 [나중에].
 */
type Key = keyof Avatar;
const ROWS: Key[] = ['skin', 'hair', 'hairColor'];
/** 내 벽은 알약 줄 대신 그림 칸 오른쪽 위 버튼(누를 때마다 다음 색) — 줄을 하나 더 넣으면 390×692에서 넘친다 */
const KEYS: Key[] = [...ROWS, 'wall'];
const STAGE = 212; // 서 있는 그림 106칸(머리 위 빈칸 뺌) × 2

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

  const changed = KEYS.some((k) => a[k] !== saved[k]);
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
    </>
  );
  return (
    <Screen footer={footer}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{first ? T.firstTitle : T.title}</Text>
        {/* 처음 만들기는 제목 오른쪽 [나중에](한 화면에 들어가게 아래 버튼 줄 대신 여기).
            그 밖엔 웹만 ✕ — 토스판은 토스 위쪽 바에 뒤로·닫기가 있어서 자체 닫기를 두지 않는다 */}
        {first ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={close} style={styles.later}>
            <Text style={styles.laterText}>{T.later}</Text>
          </Pressable>
        ) : IS_TOSS ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={T.close} hitSlop={8} onPress={close} style={styles.x}>
            <Text style={styles.xText}>✕</Text>
          </Pressable>
        )}
      </View>
      <Rule weight="row" />

      {/* 사이 간격은 화면 높이에 따라 늘었다 줄었다(Gap): 692px에선 빽빽하게 다 들어가고, 더 긴 휴대폰(토스 앱 등)에선 고르게 넉넉해진다 */}
      <Gap min={space(1)} max={space(10)} />
      <View style={[styles.stage, { backgroundColor: wallColor(a) }]}>
        <Mochi avatar={a} size={STAGE} crop="stand" />
        <Pressable accessibilityRole="button" accessibilityLabel={T.random} onPress={() => setA((v) => randomAvatar(v.wall))} style={({ pressed }) => [styles.shuffle, pressed && styles.pressed]}>
          <ShuffleIcon />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={T.next(T.wall)} onPress={() => step('wall', 1)} style={({ pressed }) => [styles.wallBtn, pressed && styles.pressed]}>
          <View style={[styles.wallDot, { backgroundColor: wallColor(a) }]} />
          <Text style={styles.wallText}>{T.wall}</Text>
        </Pressable>
      </View>

      <Gap min={space(1)} max={space(10)} />
      {ROWS.map((k, i) => {
        const cur = AVATAR_OPTIONS[k].find((o) => o.id === a[k]) ?? AVATAR_OPTIONS[k][0];
        return (
          <Fragment key={k}>
          {i ? <Gap min={space(1)} max={space(4)} /> : null}
          <View style={styles.row}>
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
          </Fragment>
        );
      })}

      <Gap min={space(2)} max={space(12)} />
      <View style={styles.lineup}>
        <Text style={[type.label, styles.lineupTitle]}>{T.preview}</Text>
        <View style={styles.floor}>
          {/* 바닥 띠: 4명이 같은 바닥 위에 서고, 운동 이름은 바닥 띠 안에 쓴다(한 화면에 들어가게) */}
          <View style={styles.floorBand} />
          {EXERCISES.map((e) => (
            <View key={e} style={styles.slot}>
              <Mochi avatar={a} exercise={e} size={120} crop="row" />
              <Text style={styles.name} numberOfLines={1}>{T.exercise[e]}</Text>
            </View>
          ))}
        </View>
      </View>
      {/* 남는 높이는 맨 아래로(사이 간격이 끝없이 벌어지지 않게) */}
      <View style={styles.rest} />
    </Screen>
  );
}

/** 늘었다 줄었다 하는 간격: 남는 높이를 나눠 갖되 min~max 사이 */
function Gap({ min, max }: { min: number; max: number }) {
  return <View style={{ flexGrow: 1, flexShrink: 0, minHeight: min, maxHeight: max }} />;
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

// 390×692(아이폰 Safari 보이는 높이)에서 스크롤 없이 한 화면에 (사용자 요청 2026-12-08).
// 더 긴 화면(토스 앱 실기기)에선 Gap이 늘어나 너무 모여 보이지 않게(사용자 요청 2026-12-08, 1.3.1).
const BAND = 24; // 바닥 띠 높이(운동 이름이 들어감)
const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: layout.minTouch + space(2), paddingTop: space(1), paddingBottom: space(1) },
  title: { ...type.rankName, fontSize: 36, lineHeight: 40, color: color.black },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  xText: { ...font.bodyBold, fontSize: 20, color: color.black },
  later: { minHeight: layout.minTouch, justifyContent: 'center' },
  laterText: { ...font.bodySemi, fontSize: 15, color: color.bodyGray },
  stage: { alignItems: 'center', justifyContent: 'flex-end', borderRadius: radius.card, overflow: 'hidden' },
  shuffle: {
    position: 'absolute', left: space(2), top: space(2),
    width: layout.minTouch, height: layout.minTouch, borderRadius: layout.minTouch / 2,
    backgroundColor: color.cream, alignItems: 'center', justifyContent: 'center',
  },
  wallBtn: {
    position: 'absolute', right: space(2), top: space(2), flexDirection: 'row', alignItems: 'center', gap: space(1.5),
    height: layout.minTouch, paddingHorizontal: space(3), borderRadius: layout.minTouch / 2, backgroundColor: color.cream,
  },
  wallDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: color.checkLine },
  wallText: { ...font.bodyBold, fontSize: 14, color: color.black },
  pressed: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  rowLabel: { width: 64, color: color.bodyGray },
  pill: { flex: 1, flexDirection: 'row', alignItems: 'center', height: layout.minTouch, borderRadius: layout.minTouch / 2, backgroundColor: color.surface },
  arrow: { width: layout.minTouch, height: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2) },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: color.checkLine },
  valueText: { ...font.bodyBold, fontSize: 16, color: color.black },
  rest: { flexGrow: 0.5, flexShrink: 0 },
  lineup: { paddingTop: space(3), backgroundColor: color.surface, borderRadius: radius.card, overflow: 'hidden' },
  lineupTitle: { color: color.black, paddingHorizontal: space(4) },
  // 칸 4개는 같은 폭(약 81). 그림(104)이 칸보다 넓어 양옆으로 투명한 여백이 겹치지만 몸 사이 간격은 같다. 양끝 여백 12 = 근력 바벨이 안 잘리는 최소
  floor: { flexDirection: 'row', marginTop: space(0.5), paddingHorizontal: space(3) },
  floorBand: { position: 'absolute', left: 0, right: 0, top: 120, height: BAND, backgroundColor: color.line },
  slot: { flex: 1, alignItems: 'center' },
  name: { ...font.bodySemi, fontSize: 12, lineHeight: BAND, height: BAND, color: color.black },
});
