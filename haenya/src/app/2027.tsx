import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Rule } from '../components/Rule';
import { Mochi } from '../components/Mochi';
import { Screen } from '../components/Screen';
import { checkDate } from '../lib/dates';
import { fitHeadline } from '../lib/fit';
import type { Avatar } from '../lib/mochi';
import { useSession } from '../lib/session';
import { IS_TOSS } from '../lib/target';
import { useHydrated } from '../lib/useHydrated';
import { color, radius, space, type } from '../theme';
import { T } from '../copy/ready';

const NEW_YEAR = '2027-01-01';

/** 같이 달리는 네 명(모양만 다르게, 실제 사람 아님) */
const CREW: Avatar[] = [
  { skin: 'light', hair: 'm_short_crop', hairColor: 'black', wall: 'gray' },
  { skin: 'light', hair: 'f_bob', hairColor: 'brown', wall: 'gray' },
  { skin: 'tan', hair: 'm_spiky', hairColor: 'black', wall: 'gray' },
  { skin: 'light', hair: 'f_ponytail', hairColor: 'black', wall: 'gray' },
];
/** stand 칸 높이 106의 1배(도트 정수 배율). 네 명이 390 폭에 들어가게 */
const CREW_SIZE = 106;

/** 1월 1일까지 남은 날 (하루 기준 새벽 3시). 1월 1일이 되면 0 이하 */
function daysToNewYear(today: string): number {
  return Math.round((Date.parse(`${NEW_YEAR}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

/**
 * 2027 준비 모임 (/2027, 사용자 요청 2026-12-16): 2027 전에 미리 시작하려는 사람을 부르는 홍보 링크.
 * 운동 횟수 혜택은 없다(본질을 해친다 — 사용자). "12월은 몸풀기, 1월 1일 다 같이 0부터"는 올해 횟수가
 * 1월 1일에 원래 0으로 돌아가는 것을 그대로 말한 것. 큰 제목 "2027 먼저 간다." + 캐릭터 네 명이 같이 달린다 + 주 버튼 하나(시안 C, 사용자 선택 2026-12-16).
 * 날짜로 바뀌는 글자는 화면이 뜬 뒤에만(#418). 1월 1일부터는 제목·문장이 바뀐다.
 */
export default function Ready() {
  const s = useSession();
  const hydrated = useHydrated();
  const after = daysToNewYear(checkDate()) <= 0;
  const member = !!s.session;
  const title = hydrated && after ? T.titleAfter : T.title;

  const start = () => {
    if (member) router.replace('/home' as never);
    else if (IS_TOSS) router.replace('/');
    else router.push('/login?next=/create-group' as never);
  };

  return (
    <Screen>
      <Text style={[type.label, styles.tag]}>{T.tag}</Text>
      <Text style={[type.headline, styles.headline, fitHeadline(title)]}>{title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>{hydrated && after ? T.lineAfter : T.line}</Text>
      <View style={styles.crew} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {CREW.map((a, i) => (
          <Mochi key={i} avatar={a} exercise="run" size={CREW_SIZE} crop="stand" motion style={styles.runner} />
        ))}
      </View>
      <View style={styles.actions}>
        <Button label={member ? T.home : hydrated && after ? T.startAfter : T.start} onPress={start} busy={s.loading} />
        {!member && !IS_TOSS ? <Button variant="text" label={T.restore} onPress={() => router.push('/restore')} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tag: { color: color.bodyGray, paddingTop: space(7) },
  headline: { color: color.red, paddingTop: space(1), paddingBottom: space(3) },
  crew: {
    height: 200,
    marginTop: 'auto',
    borderRadius: radius.card,
    backgroundColor: color.surface,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // 칸(120)보다 사람이 좁아서 겹쳐 세운다
  runner: { marginHorizontal: -18 },
  sentence: { color: color.black, paddingTop: space(4), paddingBottom: space(5) },
  actions: { gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
