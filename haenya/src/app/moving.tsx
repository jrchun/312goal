import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { profileComplete, useSession } from '../lib/session';
import { IS_TOSS } from '../lib/target';
import { isMovedToToss } from '../lib/tossMove';
import { color, font, layout, line, space, type } from '../theme';
import { T } from '../copy/moving';

/**
 * 토스 이사 안내 (사용자 요청 2026-12-06) — 연말 2+1 포스터(/event)처럼 전단 모양.
 * 한 문장: "토스로 옮겨 간다. 기록 그대로, 웹도 계속." 로그인 없이도 볼 수 있다. 웹판 전용(토스판은 홈으로).
 * 버튼까지 한 화면에 (아이폰 Safari 보이는 높이 약 690px 기준)
 */
export default function MovingPage() {
  const s = useSession();
  const ready = !!s.session && profileComplete(s);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    if (IS_TOSS || !ready) return;
    isMovedToToss().then(setMoved, () => setMoved(false));
  }, [ready]);

  if (IS_TOSS) return <Redirect href="/" />;

  return (
    <Screen>
      {/* 빨강 머리: 거대한 "이사." */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroLabel}>{T.heroLabel}</Text>
          <View style={styles.sticker}>
            <Text style={styles.stickerText}>{T.sticker}</Text>
          </View>
        </View>
        <View style={styles.heroRule} />
        <Text style={styles.big}>{T.big}</Text>
        <Text style={styles.heroLine}>{T.heroLine}</Text>
      </View>

      {/* 웹 → 웹+토스 (웹은 없어지지 않는다) */}
      <View style={styles.fromRow}>
        <Text style={[type.label, styles.fromLabel]}>{T.fromLabel}</Text>
        <Text style={styles.from}>{T.from}</Text>
        <Text style={styles.arrow}>→</Text>
        <Text style={styles.to}>{T.to}</Text>
      </View>
      <Rule />

      {T.rules.map(([k, v]) => (
        <View key={k} style={styles.ruleRow}>
          <Text style={[type.label, styles.ruleKey]}>{k}</Text>
          <Text style={[type.sentence, styles.ruleVal]}>{v}</Text>
        </View>
      ))}

      {/* 떼어 가는 전단 꼬리 */}
      <View style={styles.tabs}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={[styles.tab, i === 0 && { borderLeftWidth: 0 }]}>
            <Text style={styles.tabText}>{T.tab}</Text>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        {moved ? <Text style={[type.sentence, { color: color.black }]}>{T.moved}</Text> : null}
        {ready ? (
          moved ? (
            <Button label={T.home} onPress={() => router.replace('/home')} />
          ) : (
            <Button label={T.go} onPress={() => router.push('/move')} />
          )
        ) : (
          <Button variant="secondary" label={T.start} onPress={() => router.replace('/restore')} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginHorizontal: -layout.gutter,
    backgroundColor: color.red,
    paddingHorizontal: layout.gutter,
    paddingTop: space(3),
    paddingBottom: space(4),
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { ...font.bodyBold, fontSize: 13, letterSpacing: 1, color: color.black },
  sticker: { backgroundColor: color.cream, paddingHorizontal: space(2), paddingVertical: 1, transform: [{ rotate: '2deg' }] },
  stickerText: { ...font.display, fontSize: 20, lineHeight: 24, color: color.black },
  heroRule: { height: line.section, backgroundColor: color.line, marginTop: space(2) },
  // 웹은 글자 크기 자동 맞춤이 안 돼서 고정
  big: { ...font.display, fontSize: 150, lineHeight: 150 * 0.82, letterSpacing: -6, color: color.black, paddingTop: space(4), marginLeft: -3 },
  heroLine: { ...font.display, fontSize: 30, lineHeight: 31, color: color.black },
  fromRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2) },
  fromLabel: { color: color.black, lineHeight: 16, marginRight: 'auto' },
  from: { ...font.display, fontSize: 40, lineHeight: 48, color: color.gray },
  arrow: { ...font.display, fontSize: 28, lineHeight: 48, color: color.black },
  to: { ...font.display, fontSize: 52, lineHeight: 58, color: color.red },
  ruleRow: { flexDirection: 'row', alignItems: 'baseline', gap: space(3), paddingVertical: space(2), borderBottomWidth: line.row, borderBottomColor: color.line },
  ruleKey: { width: 48, color: color.black },
  ruleVal: { flex: 1, color: color.black, lineHeight: 18 },
  tabs: { flexDirection: 'row', marginTop: space(3), borderTopWidth: 2, borderTopColor: color.black, borderStyle: 'dashed' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: space(1), borderLeftWidth: 1.5, borderLeftColor: color.black, borderStyle: 'dashed' },
  tabText: { ...font.display, fontSize: 12, lineHeight: 14, textAlign: 'center', color: color.black },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(3), paddingBottom: space(4) },
});
