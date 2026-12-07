/**
 * 토스판 처음 온 사람용 소개 (한 장, 2026-12-07 사용자 확정: 3장 → 1장).
 * 토스 노출 가이드 UX 원칙 "첫 화면에서 가장 먼저 할 일이 분명할 것"에 맞춰, 넘기는 단계 없이 [시작하기] 하나.
 * 예전 3장의 내용(사진 한 장 · 주 3번 올해 150번 · 찌르기·리그)은 번호 줄 3개로 남기고, 샘플 인증 카드를 같이 보여 준다.
 * 초대 링크로 온 사람은 초대 화면이 소개를 대신한다.
 */
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Rule } from '../../components/Rule';
import { SampleCard } from '../../components/SampleCard';
import { Screen } from '../../components/Screen';
import { color, font, space, type } from '../../theme';

const POINTS = [
  { title: '운동한 날, 사진 한 장', line: '하루 한 번 인증하면 1회예요.' },
  { title: '주 3번, 올해 150번', line: '일주일에 3번 채우고, 한 해 동안 쌓아요.' },
  { title: '안 한 친구는 찔러요', line: '혼자면 이번 주 리그 20명과 겨뤄요.' },
];

export function TossIntro({ onDone }: { onDone: () => void }) {
  return (
    <Screen footer={<Button label="시작하기" onPress={onDone} />}>
      <Text style={styles.title}>{'오늘\n했나요?'}</Text>
      <Rule />
      <View style={styles.points}>
        {POINTS.map((p, i) => (
          <View key={p.title} style={styles.point}>
            <Text style={styles.num}>{i + 1}</Text>
            <View style={styles.pointText}>
              <Text style={styles.pointTitle}>{p.title}</Text>
              <Text style={type.caption}>{p.line}</Text>
            </View>
          </View>
        ))}
      </View>
      <SampleCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.red, paddingTop: space(6), paddingBottom: space(4) },
  points: { gap: space(3), paddingTop: space(4) },
  point: { flexDirection: 'row', gap: space(3), alignItems: 'flex-start' },
  num: { ...font.display, fontSize: 20, lineHeight: 24, color: color.red, width: space(4) },
  pointText: { flex: 1, gap: 2 },
  pointTitle: { ...type.sentence, ...font.bodyBold, color: color.black },
});
