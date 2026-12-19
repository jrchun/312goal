import { StyleSheet, Text } from 'react-native';
import { PublicRank } from '../../components/PublicRank';
import { Screen } from '../../components/Screen';
import { TopBar } from '../../components/TopBar';
import { addDays, checkDate, weekName, weekStart } from '../../lib/dates';
import { useSession } from '../../lib/session';
import { color, space, type } from '../../theme';
import { T } from '../../copy/group';

/**
 * 순위 탭 (사용자 결정 2026-12-15: 하단 메뉴 홈 / 순위 / 그룹 / 마이, 순위 = A안 "이번 주 리그 20명").
 * 그룹이 없어도 가입하면 바로 여기서 모르는 사람들과 이번 주 횟수로 겨룬다. 이름(성 빼고)·캐릭터·횟수만, 사진은 절대 없다.
 * 그룹(친구)과는 섞지 않는다(2026-12-10 결정) — 친구 순위는 그룹 탭.
 */
export default function Rank() {
  const { membership, session } = useSession();
  const group = membership?.group;
  // 오른쪽 위: 새 리그까지 며칠 (2026-12-19 사용자: "월요일마다 새로"는 뜻이 불분명). 리그는 월요일 03시에 새로 짠다
  const today = checkDate();
  const left = Math.round((Date.parse(addDays(weekStart(today), 7)) - Date.parse(today)) / 86_400_000);
  return (
    <Screen>
      <TopBar left={T.rankHead(weekName(today))} right={T.rankRenew(left)} />
      <Text style={styles.title}>{T.rankTitle}</Text>
      {group && session ? <PublicRank group={group} uid={session.user.id} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 34, lineHeight: 40, color: color.black, paddingTop: space(1), paddingBottom: space(3) },
});
