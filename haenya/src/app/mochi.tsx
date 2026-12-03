import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { ColorStrip } from '../components/ColorStrip';
import { Label, Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { saveMochi } from '../lib/account';
import { errorMessage } from '../lib/errors';
import { type Avatar, DEFAULT_AVATAR, EXERCISES, type Exercise, GRAD_TYPES, randomAvatar, toAvatar } from '../lib/mochi';
import { MOCHI_INTRO_PREF } from '../lib/mochiIntro';
import { setPref } from '../lib/prefs';
import { nextRoute, useSession } from '../lib/session';
import { loadGroupTab } from '../lib/tabData';
import { useScreenFocused } from '../lib/useScreenFocused';
import { useHydrated } from '../lib/useHydrated';
import { color, font, line, radius, space, type } from '../theme';
import { T } from '../copy/mochi';

/**
 * 내 모찌 꾸미기 (사용자 확정 2026-12-03): 몸 색(그라데이션 모양 + 시작색·끝색) / 머리띠 색.
 * 색은 연속 팔레트 막대에서 고른다. 위 큰 모찌를 누르면 운동 4가지 모습으로 바뀐다.
 * 캐릭터 이름은 "했나요정"(화면 문장에선 "요정", 사용자 결정 2026-12-03). 코드 이름은 mochi 그대로.
 * `?first=1`: 처음 한 번 만들기(가입 직후 `next=/onboarding`, 이미 쓰던 사람은 홈에서 한 번 띄움). 나중에도 된다.
 */
export default function MochiScreen() {
  const s = useSession();
  const params = useLocalSearchParams<{ first?: string; next?: string }>();
  const first = useHydrated() && params.first === '1'; // 정적 HTML과 첫 화면을 맞춘다(lib/useHydrated)
  const focused = useScreenFocused();
  const saved = useMemo(() => toAvatar(s.profile?.mochi), [s.profile?.mochi]);
  const [a, setA] = useState<Avatar>(saved);
  const [pose, setPose] = useState<Exercise>('strength');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (focused && !s.loading && !s.session) return <Redirect href={nextRoute(s) as never} />;

  const changed = a.b1 !== saved.b1 || a.b2 !== saved.b2 || a.grad !== saved.grad || a.band !== saved.band;
  const set = (patch: Partial<Avatar>) => setA((v) => ({ ...v, ...patch }));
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

  return (
    <Screen>
      <Text style={styles.title}>{first ? T.firstTitle : T.title}</Text>
      <Rule />
      {first ? <Text style={[type.sentence, styles.firstLine]}>{T.firstLine}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={T.nextPose}
        onPress={() => setPose(EXERCISES[(EXERCISES.indexOf(pose) + 1) % EXERCISES.length])}
        style={styles.stage}
      >
        <Mochi avatar={a} exercise={pose} size={200} />
        <Text style={[type.caption, styles.poseText]}>{T.poseHint(T.exercise[pose])}</Text>
      </Pressable>

      <Label>{T.bodyShape}</Label>
      <View style={styles.grads}>
        {GRAD_TYPES.map((g) => {
          const on = a.grad === g;
          return (
            <Pressable
              key={g}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={T.grad[g]}
              onPress={() => set({ grad: g })}
              style={[styles.grad, on ? styles.gradOn : styles.gradOff]}
            >
              <Mochi avatar={{ ...a, grad: g }} exercise="yoga" />
              <Text style={[styles.gradText, on && styles.gradTextOn]} numberOfLines={1}>{T.grad[g]}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[type.label, styles.stripLabel]}>{a.grad === 'v' || a.grad === 'd' ? T.startTop : T.startCenter}</Text>
      <ColorStrip kind="body" value={a.b1} label={T.startTop} onChange={(b1) => set({ b1 })} />
      <Text style={[type.label, styles.stripLabel]}>{a.grad === 'v' || a.grad === 'd' ? T.endBottom : T.endEdge}</Text>
      <ColorStrip kind="body" value={a.b2} label={T.endBottom} onChange={(b2) => set({ b2 })} />

      <View style={styles.gap}><Label>{T.band}</Label></View>
      <ColorStrip kind="band" value={a.band} label={T.band} onChange={(band) => set({ band })} />

      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label={first ? T.firstSave : T.save} onPress={save} busy={busy} disabled={!first && !changed} />
        <View style={styles.row}>
          <Button variant="text" label={T.random} onPress={() => setA(randomAvatar())} />
          {first ? null : <Button variant="text" label={T.reset} onPress={() => setA(DEFAULT_AVATAR)} />}
          <Button variant="text" label={first ? T.later : T.close} onPress={close} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.black, paddingTop: space(4), paddingBottom: space(2) },
  firstLine: { color: color.black, paddingTop: space(3) },
  stage: { alignItems: 'center', paddingVertical: space(3), marginTop: space(3), marginBottom: space(3), backgroundColor: color.mochiBg, borderRadius: radius.card },
  poseText: { color: color.bodyGray },
  grads: { flexDirection: 'row', gap: space(2), paddingTop: space(2), paddingBottom: space(1) },
  grad: { flex: 1, alignItems: 'center', paddingBottom: space(1), borderWidth: line.selected, borderRadius: radius.button, overflow: 'hidden', backgroundColor: color.mochiBg },
  gradOff: { borderColor: 'transparent' },
  gradOn: { borderColor: color.red },
  gradText: { ...font.bodySemi, fontSize: 11, color: color.black },
  gradTextOn: { ...font.bodyBold, color: color.textRed },
  stripLabel: { color: color.black, paddingTop: space(3) },
  gap: { paddingTop: space(4) },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(6), paddingBottom: space(5) },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
