import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { GoalGrid } from '../components/GoalGrid';
import { Screen } from '../components/Screen';
import { FULL_SEASON_GOAL } from '../lib/dates';
import { nextRoute, profileComplete, useSession } from '../lib/session';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, space, type } from '../theme';
import { GOAL as T } from '../copy/start';

/**
 * 목표 설명 — 처음 한 번, 캐릭터 만들기 다음 → 홈 (사용자 결정 2026-12-17 3-B안. 0번째 연습 인증은 같은 날 뺐다).
 * 한 번에 150을 주는 것보다 "주 3번이 쌓여 150"이 진입장벽이 낮아 보인다(사용자). 한 해 중간에 온 사람은 올해 목표 한 줄을 덧붙인다.
 * 주간 목표가 없는 그룹(건강모임_2026, 2026년만)은 이 화면을 건너뛴다.
 */
export default function Goal() {
  const s = useSession();
  const focused = useScreenFocused();
  if (focused && !s.loading && (!s.session || !profileComplete(s) || !s.membership)) return <Redirect href={nextRoute(s) as never} />;
  if (focused && s.membership && s.membership.group.weekly_goal == null) return <Redirect href="/home" />;
  const season = s.membership?.season_goal ?? FULL_SEASON_GOAL;

  return (
    <Screen footer={<Button label={T.ok} onPress={() => router.replace('/home')} />}>
      <Text style={styles.title}>{T.title}</Text>
      <Text style={[type.sentence, styles.line]}>{T.line}</Text>
      <GoalGrid style={styles.box} />
      {season < FULL_SEASON_GOAL ? <Text style={[type.sentence, styles.year]}>{T.thisYear(season)}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 40, lineHeight: 46, color: color.black, paddingTop: space(10) },
  line: { color: color.bodyGray, paddingTop: space(3) },
  box: { marginTop: space(6) },
  year: { color: color.black, paddingTop: space(4) },
});
