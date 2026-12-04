import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Rule } from './Rule';
import { Screen } from './Screen';
import { color, font, layout, line, radius, space, type } from '../theme';
import { T } from '../copy/checkin';

/**
 * 첫 인증 전에 한 번만 넘겨 보는 안내 2장 (사용자 결정 2026-12-04).
 *  1장: 뭘 찍을지 (예시 3가지) · 2장: 쌓이면 빨리감기 영상이 된다 + 같은 자리에서 찍는 팁.
 * 그림은 넣지 않는다(디자인 규칙) — 예시는 글자 칸, 영상은 칸이 늘어나는 줄로.
 */
export function CheckinIntro({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <View style={styles.dots}>
            {[0, 1].map((i) => (
              <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
            ))}
          </View>
          {page === 0 ? (
            <Button label={T.introNext} onPress={() => setPage(1)} />
          ) : (
            <Button label={T.introStart} onPress={onDone} />
          )}
        </View>
      }
    >
      <View style={styles.top}>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onDone} style={styles.skip}>
          <Text style={[type.caption, { color: color.black }]}>{T.introSkip}</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>{page === 0 ? T.intro1Title : T.intro2Title}</Text>
      <Rule />
      {page === 0 ? (
        <View style={styles.body}>
          <View style={styles.examples}>
            {T.introExamples.map((e, i) => (
              <View key={e} style={styles.example}>
                <Text style={styles.exampleNo}>{i + 1}</Text>
                <Text style={styles.exampleText}>{e}</Text>
              </View>
            ))}
          </View>
          <Text style={[type.caption, styles.note]}>{T.intro1Note}</Text>
        </View>
      ) : (
        <View style={styles.body}>
          <View style={styles.film}>
            {Array.from({ length: 7 }, (_, i) => (
              <View key={i} style={[styles.frame, i === 6 && styles.frameToday]}>
                {i === 6 ? <Text style={styles.frameText}>{T.introToday}</Text> : null}
              </View>
            ))}
          </View>
          <Text style={[type.sentence, { color: color.black }]}>{T.intro2Line}</Text>
          <View style={styles.tip}>
            <Text style={styles.tipLabel}>{T.introTip}</Text>
            <Text style={[type.caption, styles.tipText]}>{T.introTipText}</Text>
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', minHeight: layout.minTouch, alignItems: 'center' },
  skip: { minHeight: layout.minTouch, justifyContent: 'center' },
  title: { ...type.rankName, fontSize: 56, lineHeight: 60, color: color.black, paddingBottom: space(4) },
  body: { gap: space(4), paddingTop: space(5) },
  examples: { flexDirection: 'row', gap: space(2) },
  example: {
    flex: 1,
    aspectRatio: 3 / 4,
    backgroundColor: color.surface,
    borderWidth: line.cell, // 웹판은 바탕과 칸 색이 같아서 선으로 (토스판 0)
    borderColor: color.line,
    borderRadius: radius.photo,
    padding: space(2),
    justifyContent: 'space-between',
  },
  exampleNo: { ...font.display, fontSize: 28, lineHeight: 32, color: color.red },
  exampleText: { ...font.bodyBold, fontSize: 13, lineHeight: 17, color: color.black },
  note: { color: color.black },
  film: { flexDirection: 'row', gap: 3 },
  frame: { flex: 1, aspectRatio: 3 / 4, backgroundColor: color.surface, borderWidth: line.cell, borderColor: color.line, borderRadius: radius.cell },
  frameToday: { backgroundColor: color.red, borderColor: color.red, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: space(1) },
  frameText: { ...font.bodyBold, fontSize: 10, color: color.paper },
  tip: { flexDirection: 'row', gap: space(3), alignItems: 'flex-start', backgroundColor: color.surface, borderWidth: line.cell, borderColor: color.line, borderRadius: radius.card, padding: space(3) },
  tipLabel: { ...font.display, fontSize: 18, lineHeight: 20, color: color.red },
  tipText: { flex: 1, color: color.black },
  footer: { gap: space(3), paddingVertical: space(4) },
  dots: { flexDirection: 'row', gap: space(1), justifyContent: 'center' },
  dot: { width: 6, height: 6, backgroundColor: color.line, borderRadius: radius.cell },
  dotOn: { width: 18, backgroundColor: color.red },
});
