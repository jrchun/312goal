import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Rule } from '../components/Rule';
import { RunningFairy } from '../components/RunningFairy';
import { Screen } from '../components/Screen';
import { checkDate } from '../lib/dates';
import { useSession } from '../lib/session';
import { IS_TOSS } from '../lib/target';
import { useHydrated } from '../lib/useHydrated';
import { color, font, space, type } from '../theme';
import { T } from '../copy/ready';

const NEW_YEAR = '2027-01-01';

/** 1월 1일까지 남은 날 (하루 기준 새벽 3시). 1월 1일이 되면 0 이하 */
function daysToNewYear(today: string): number {
  return Math.round((Date.parse(`${NEW_YEAR}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

/**
 * 2027 준비 모임 (/2027, 사용자 요청 2026-12-16): 2027 전에 미리 시작하려는 사람을 부르는 홍보 링크.
 * 운동 횟수 혜택은 없다(본질을 해친다 — 사용자). "12월은 몸풀기, 1월 1일 다 같이 0부터"는 올해 횟수가
 * 1월 1일에 원래 0으로 돌아가는 것을 그대로 말한 것. 큰 D-day + 달리는 기본 요정 + 주 버튼 하나(시안 A).
 * 날짜로 바뀌는 글자는 화면이 뜬 뒤에만(#418). 1월 1일부터는 "2027" 제목으로.
 */
export default function Ready() {
  const s = useSession();
  const hydrated = useHydrated();
  const left = daysToNewYear(checkDate());
  const after = left <= 0;
  const member = !!s.session;
  const big = !hydrated ? ' ' : after ? T.after : `D-${left}`;

  const start = () => {
    if (member) router.replace('/home' as never);
    else if (IS_TOSS) router.replace('/');
    else router.push('/login?next=/create-group' as never);
  };

  return (
    <Screen>
      <Text style={[type.label, styles.tag]}>{T.tag}</Text>
      <Text style={styles.big} numberOfLines={1}>
        {big}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>{hydrated && after ? T.lineAfter : T.line}</Text>
      <RunningFairy />
      <View style={styles.actions}>
        <Button label={member ? T.home : hydrated && after ? T.startAfter : T.start} onPress={start} busy={s.loading} />
        {!member && !IS_TOSS ? <Button variant="text" label={T.restore} onPress={() => router.push('/restore')} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tag: { color: color.bodyGray, paddingTop: space(7) },
  // 웹은 글자 크기 자동 맞춤이 안 돼서 고정: "D-16"이 390 폭 안에 들어가는 크기
  big: { ...font.display, fontSize: 132, lineHeight: 132 * 0.9, letterSpacing: -5, color: color.red, paddingTop: space(1), paddingBottom: space(2), marginLeft: -4 },
  sentence: { color: color.black, paddingTop: space(4) },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
