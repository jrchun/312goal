/**
 * 토스판 처음 온 사람용 소개 3장 (시안, 2026-12-04). 토스에서 검색해 들어온 사람은 대부분 혼자라
 * 이름 입력칸 전에 "어떤 서비스인지 · 어떻게 하는지"를 먼저 보여 준다. 초대 링크로 온 사람은 초대 화면이 소개를 대신한다.
 *  1장 무엇: 운동한 날 사진 한 장 · 2장 어떻게: 주 3번, 올해 150번 · 3장 같이: 친구 순위·찌르기, 혼자면 리그
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { RankRow } from '../../components/RankRow';
import { Rule } from '../../components/Rule';
import { SampleCard } from '../../components/SampleCard';
import { Screen } from '../../components/Screen';
import { color, font, layout, radius, space, type } from '../../theme';

const PAGES = [
  { title: '오늘\n했나요?', line: '친구들과 운동 인증을 해요.\n운동한 날, 사진 한 장이면 끝나요.' },
  { title: '주 3번,\n올해 150번', line: '하루 한 번 인증하면 1회예요.\n일주일에 3번을 채우고, 한 해 동안 쌓아 가요.' },
  { title: '안 하는 친구를\n찔러줘요', line: '친구와 순위를 겨루고, 안 한 친구를 찔러요.\n혼자여도 이번 주 리그에서 20명과 겨뤄요.' },
];

export function TossIntro({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;
  const p = PAGES[page];
  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <View style={styles.dots}>
            {PAGES.map((_, i) => (
              <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
            ))}
          </View>
          <Button label={last ? '시작하기' : '다음'} onPress={() => (last ? onDone() : setPage(page + 1))} />
        </View>
      }
    >
      <View style={styles.top}>
        {last ? null : (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onDone} style={styles.skip}>
            <Text style={[type.caption, { color: color.black }]}>건너뛰기</Text>
          </Pressable>
        )}
      </View>
      <Text style={[styles.title, page === 0 && { color: color.red }]}>{p.title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.line]}>{p.line}</Text>
      {page === 0 ? <SampleCard /> : page === 1 ? <Progress /> : <Ranks />}
    </Screen>
  );
}

/** 2장 그림: 홈 진행 칸 모양 (이번 주 2/3 · 올해 42/150) */
function Progress() {
  return (
    <View style={styles.visual}>
      <View style={styles.card}>
        <Text style={styles.cardLabel}>이번 주</Text>
        <Text style={styles.big}>
          2<Text style={styles.bigRest}>/3</Text>
        </Text>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: '66%' }]} />
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardLabel}>올해</Text>
        <Text style={styles.mid}>
          42<Text style={styles.bigRest}> / 150회</Text>
        </Text>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: '28%' }]} />
        </View>
      </View>
    </View>
  );
}

/** 3장 그림: 순위 줄 3개 (나 = 연한 빨강) */
function Ranks() {
  return (
    <View style={styles.visual}>
      <RankRow rank={1} name="민지" value="3번" compact />
      <RankRow rank={2} name="나" value="2번" isMe compact />
      <RankRow rank={3} name="준호" value="0번" sub="찔러 볼까요?" compact />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', minHeight: layout.minTouch, alignItems: 'center' },
  skip: { minHeight: layout.minTouch, justifyContent: 'center' },
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.black, paddingBottom: space(4) },
  line: { color: color.black, paddingTop: space(4) },
  visual: { gap: space(2), paddingTop: space(6) },
  card: { backgroundColor: color.surface, borderRadius: radius.card, padding: space(4), gap: space(2) },
  cardLabel: { ...type.caption },
  big: { ...font.display, fontSize: 56, lineHeight: 60, color: color.black },
  mid: { ...font.display, fontSize: 32, lineHeight: 38, color: color.black },
  bigRest: { color: color.gray },
  bar: { height: space(2), borderRadius: space(1), overflow: 'hidden', backgroundColor: color.line },
  barFill: { height: '100%', backgroundColor: color.red },
  footer: { gap: space(3) },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space(2) },
  dot: { width: space(2), height: space(2), borderRadius: space(1), backgroundColor: color.line },
  dotOn: { backgroundColor: color.red },
});
