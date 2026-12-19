import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { checkDate } from '../lib/dates';
import { fitHeadline } from '../lib/fit';
import { funnelStep, funnelView } from '../lib/funnel';
import { useGuestStart } from '../lib/guestStart';
import type { Avatar } from '../lib/mochi';
import { useSession } from '../lib/session';
import { IS_TOSS } from '../lib/target';
import { useHydrated } from '../lib/useHydrated';
import { color, font, radius, space, type } from '../theme';
import { T } from '../copy/ready';

const NEW_YEAR = '2027-01-01';
const LATE: Avatar = { skin: 'light', hair: 'm_short_crop', hairColor: 'black', wall: 'gray' };
/** 오늘 시작: 한 명이 앞에, 두 명이 뒤에서 같이 달린다(사용자 요청 2026-12-16) */
const LEAD: Avatar = { skin: 'light', hair: 'f_bob', hairColor: 'brown', wall: 'gray' };
const BACK: Avatar[] = [
  { skin: 'tan', hair: 'm_spiky', hairColor: 'black', wall: 'gray' },
  { skin: 'light', hair: 'f_ponytail', hairColor: 'black', wall: 'gray' },
];
/** stand 칸 높이 106의 1배(도트 정수 배율) */
const SIZE = 106;

/** 1월 1일까지 남은 날 (하루 기준 새벽 3시). 1월 1일이 되면 0 이하 */
function daysToNewYear(today: string): number {
  return Math.round((Date.parse(`${NEW_YEAR}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

/**
 * 새해 운동 미리 시작 (/2027, 사용자 요청 2026-12-16): 2027 전에 미리 운동을 시작하려는 사람을 부르는 홍보 링크.
 * 운동 횟수 혜택은 없다(본질을 해친다 — 사용자). "2027 준비 모임"은 처음 온 사람이 알기 어려워서(사용자) 빼고,
 * "1월 1일 말고 오늘." + 누워 있는 캐릭터(1월 1일에 시작) vs 달리는 캐릭터(오늘 시작) 비교로 바로 알게 한다(시안 B).
 * 날짜로 바뀌는 글자(D-n, 1월 1일 이후 문구)는 화면이 뜬 뒤에만(#418).
 */
export default function Ready() {
  const s = useSession();
  const hydrated = useHydrated();
  const left = daysToNewYear(checkDate());
  const after = hydrated && left <= 0;
  const member = !!s.session;
  const title = after ? T.titleAfter : T.title;

  // 이탈 기록: 로그인 상태를 읽은 뒤 한 번(이미 회원이면 운영자 표에서 빠진다)
  useEffect(() => {
    if (hydrated && !s.loading) funnelView('2027');
  }, [hydrated, s.loading]);

  // 웹: 이름 묻지 않고 바로 시작(첫 화면과 같은 버튼, 2026-12-17 "한 페이지만에 넘어가게")
  const guest = useGuestStart();
  const start = () => {
    if (member && !guest.busy) router.replace('/home' as never);
    else if (IS_TOSS) {
      funnelStep('start');
      router.replace('/');
    } else guest.start('/home');
  };

  return (
    <Screen>
      <Text style={[type.label, styles.tag]}>{hydrated && !after ? T.tag(left) : ' '}</Text>
      <Text style={[type.headline, styles.headline, fitHeadline(title)]}>{title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>{after ? T.lineAfter : T.line}</Text>
      <View style={styles.steps}>
        {T.steps.map((t, i) => (
          <View key={i} style={styles.step}>
            <Text style={styles.stepNum}>{i + 1}</Text>
            <Text style={[type.sentence, styles.stepText]}>{t}</Text>
          </View>
        ))}
      </View>
      <View style={styles.compare} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.col}>
          <View style={[styles.box, styles.dim]}>
            <Mochi avatar={LATE} away size={SIZE} crop="stand" motion />
          </View>
          <Text style={[type.label, styles.lateLabel]}>{T.late}</Text>
        </View>
        <View style={styles.col}>
          <View style={styles.box}>
            <Mochi avatar={BACK[0]} exercise="run" size={SIZE} crop="stand" motion style={[styles.runner, styles.backLeft]} />
            <Mochi avatar={BACK[1]} exercise="run" size={SIZE} crop="stand" motion style={[styles.runner, styles.backRight]} />
            <Mochi avatar={LEAD} exercise="run" size={SIZE} crop="stand" motion style={[styles.runner, styles.lead]} />
          </View>
          <Text style={[type.label, styles.earlyLabel]}>{T.early}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Notice tone="error">{guest.error}</Notice>
        <Button label={member && !guest.busy ? T.home : T.start} onPress={start} busy={s.loading || guest.busy} />
        {!member && !IS_TOSS ? <Button variant="text" label={T.restore} onPress={() => {
              funnelStep('restore');
              router.push('/restore');
            }} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tag: { color: color.bodyGray, paddingTop: space(7) },
  headline: { color: color.red, paddingTop: space(1), paddingBottom: space(3) },
  sentence: { color: color.black, paddingTop: space(4), paddingBottom: space(5) },
  // 처음 온 사람용 짧은 소개 세 줄(사용자 결정 2026-12-16: 그림을 더 넣기보다 소개)
  steps: { gap: space(2) },
  step: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  stepNum: { ...font.display, fontSize: 22, lineHeight: 26, color: color.red, width: 18 },
  stepText: { color: color.black, flex: 1 },
  compare: { flexDirection: 'row', gap: space(2), marginTop: 'auto', paddingTop: space(4) },
  col: { flex: 1, alignItems: 'center', gap: space(2) },
  box: {
    alignSelf: 'stretch',
    height: 170,
    borderRadius: radius.card,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  // 칸(120)이 상자보다 넓어 겹쳐 세운다: 뒤 두 명은 조금 위·양옆, 앞 한 명은 가운데 아래
  runner: { position: 'absolute' },
  backLeft: { bottom: 26, left: '50%', marginLeft: -60 - 34 },
  backRight: { bottom: 26, left: '50%', marginLeft: -60 + 34 },
  lead: { bottom: -6, left: '50%', marginLeft: -60 },
  // 1월 1일까지 기다리는 쪽은 흐리게
  dim: { opacity: 0.55 },
  lateLabel: { color: color.bodyGray },
  earlyLabel: { ...font.bodyBold, color: color.black },
  actions: { gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
