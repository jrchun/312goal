import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BonusStar } from '../components/BonusStar';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Rule } from '../components/Rule';
import { SaveImageSheet } from '../components/SaveImageSheet';
import { Screen } from '../components/Screen';
import { useCache } from '../lib/cache';
import { makeEventCard } from '../lib/cards';
import { checkDate } from '../lib/dates';
import { EVENT_END, eventDaysLeft, eventOn } from '../lib/event';
import { siteUrl } from '../lib/invite';
import { shareCardToKakao } from '../lib/kakao';
import { useSession } from '../lib/session';
import { shareImage } from '../lib/share';
import { MyTab, myKey } from '../lib/tabData';
import { color, font, layout, line, space, type } from '../theme';

/** 예시 한 주: 4일 연속 → 쉼 → 2일 연속 = 6번 했는데 9회 */
const EXAMPLE: { day: string; v: string; bonus?: boolean }[] = [
  { day: '월', v: '1' },
  { day: '화', v: '1+1', bonus: true },
  { day: '수', v: '1' },
  { day: '목', v: '1+1', bonus: true },
  { day: '금', v: '쉼' },
  { day: '토', v: '1' },
  { day: '일', v: '1+1', bonus: true },
];

const RULES: [string, string][] = [
  ['기간', '12월 1일 화 – 12월 31일 목. 그 전 기록은 안 센다.'],
  ['방법', '이틀 연속 인증하면 둘째 날 +1. 연속 2·4·6일째마다. 하루 쉬면 처음부터.'],
  ['어디에', '올해 누적에만 더한다. 이번 주 횟수는 그대로.'],
  ['표시', '보너스 받은 인증엔 황금별.'],
];

/**
 * 연말 2+1 이벤트 (사용자 요청 2026-12-01) — 헬스장 전단처럼.
 * 한 문장: "이틀 연속 하면 하나 더 준다." 로그인 없이도 볼 수 있다(카톡으로 받은 사람).
 */
export default function EventPage() {
  const s = useSession();
  const group = s.membership?.group;
  const uid = s.session?.user.id;
  const my = useCache<MyTab>(group && uid ? myKey(group.id, uid) : null);
  const today = checkDate();
  const on = eventOn(today);
  const over = today > EVENT_END;
  const left = eventDaysLeft(today);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const member = !!group;

  const share = async () => {
    setBusy(true);
    setNotice('');
    let card: Blob | null = null;
    try {
      card = await makeEventCard();
      await shareCardToKakao({
        image: card,
        title: '했냐 연말 2+1',
        description: '이틀 연속 하면 하나 더 준다. 12월 31일까지.',
        link: `${siteUrl()}/event`,
        buttonTitle: '이벤트 보기',
      });
    } catch (e) {
      if (!(e instanceof Error && e.message === 'CANCELLED')) {
        // 카톡이 안 열리면 포스터를 저장해서 직접 보내게
        if (card && (await shareImage(card, 'haenya-2plus1.jpg')) === 'manual') setSheet(URL.createObjectURL(card));
        else if (!card) setNotice('포스터를 못 만들었다. 다시 해봐.');
      }
    }
    setBusy(false);
  };

  return (
    <Screen>
      {/* 빨강 머리: 거대한 2+1 */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroLabel}>했냐? 연말 한정 이벤트</Text>
          <View style={styles.dday}>
            <Text style={styles.ddayText}>{over ? '끝' : on ? `D-${left - 1 === 0 ? 'DAY' : left - 1}` : '곧'}</Text>
          </View>
        </View>
        <View style={styles.heroRule} />
        <Text style={styles.big}>2+1</Text>
        <View style={styles.lineRow}>
          <Text style={styles.heroLine}>이틀 연속 하면{'\n'}하나 더 준다.</Text>
          <View style={styles.starSticker}><Text style={styles.starBig}>★</Text></View>
        </View>
      </View>

      {/* 정가 → 이벤트가 */}
      <View style={styles.price}>
        <Text style={[type.label, { color: color.black }]}>이틀 연속 운동하면</Text>
        <View style={styles.priceRow}>
          <Text style={styles.priceOld}>2회</Text>
          <Text style={styles.priceArrow}>→</Text>
          <Text style={styles.priceNew}>3회</Text>
        </View>
      </View>
      <Rule />

      <View style={styles.rules}>
        {RULES.map(([k, v]) => (
          <View key={k} style={styles.ruleRow}>
            <Text style={[type.label, styles.ruleKey]}>{k}</Text>
            <Text style={[type.sentence, styles.ruleVal]}>{v}</Text>
          </View>
        ))}
      </View>

      {/* 예시 한 주 */}
      <Text style={[type.label, styles.exLabel]}>예를 들면</Text>
      <View style={styles.week}>
        {EXAMPLE.map((d) => (
          <View key={d.day} style={[styles.dayBox, d.v === '쉼' && styles.dayRest]}>
            <Text style={[type.caption, { color: color.black }]}>{d.day}</Text>
            <Text style={[styles.dayV, d.v === '쉼' && { color: color.bodyGray }]}>{d.v}</Text>
            {d.bonus ? <BonusStar size={10} /> : <View style={styles.starSpace} />}
          </View>
        ))}
      </View>
      <Text style={[type.sentence, styles.exSum]}>6번 했는데 9회. 이게 2+1.</Text>

      {member && my?.bonus != null ? (
        <View style={styles.mine}>
          <Text style={[type.label, { color: color.black }]}>지금까지 내 보너스</Text>
          <Text style={styles.mineNum}>+{my.bonus}</Text>
        </View>
      ) : null}

      {/* 떼어 가는 전단 꼬리 */}
      <View style={styles.tabs}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={[styles.tab, i === 0 && { borderLeftWidth: 0 }]}>
            <Text style={styles.tabText}>{'했\n냐\n?\n·\n2\n+\n1'}</Text>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Notice tone="error">{notice}</Notice>
        {over ? (
          <Text style={[type.sentence, { color: color.black }]}>이벤트 끝났다. 받은 보너스는 올해 누적에 그대로 있다.</Text>
        ) : (
          <Button label="단톡방에 포스터 던지기" onPress={share} busy={busy} />
        )}
        {member ? (
          <Button variant="secondary" label={on ? '오늘 인증하러' : '홈으로'} onPress={() => router.replace(on ? '/checkin' : '/home')} />
        ) : (
          <Button variant="secondary" label="했냐 시작하기" onPress={() => router.replace('/')} />
        )}
        {member ? <Button variant="text" label="홈으로" onPress={() => router.replace('/home')} /> : null}
      </View>
      <SaveImageSheet uri={sheet} onClose={() => setSheet(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginHorizontal: -layout.gutter,
    backgroundColor: color.red,
    paddingHorizontal: layout.gutter,
    paddingTop: space(4),
    paddingBottom: space(6),
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { ...font.bodyBold, fontSize: 13, letterSpacing: 1, color: color.black },
  dday: { backgroundColor: color.cream, paddingHorizontal: space(2), paddingVertical: 2, transform: [{ rotate: '2deg' }] },
  ddayText: { ...font.display, fontSize: 22, lineHeight: 26, color: color.black },
  heroRule: { height: line.section, backgroundColor: color.black, marginTop: space(2) },
  // 390 폭 기준 "2+1"이 폭을 거의 꽉 채우는 크기 (웹은 글자 크기 자동 맞춤이 안 돼서 고정)
  big: { ...font.display, fontSize: 206, lineHeight: 206 * 0.9, letterSpacing: -8, color: color.black, paddingTop: space(4), marginLeft: -4 },
  lineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  starSticker: {
    backgroundColor: color.black,
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  starBig: { fontSize: 46, lineHeight: 52, color: color.gold },
  heroLine: { ...font.display, fontSize: 40, lineHeight: 44, color: color.black, paddingTop: space(2) },
  price: { paddingTop: space(5), paddingBottom: space(4) },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space(3), paddingTop: space(1) },
  priceOld: {
    ...font.display,
    fontSize: 56,
    lineHeight: 64,
    color: color.gray,
    textDecorationLine: 'line-through',
    textDecorationColor: color.red,
  },
  priceArrow: { ...font.display, fontSize: 40, lineHeight: 64, color: color.black },
  priceNew: { ...type.progress, color: color.red },
  rules: { paddingTop: space(2) },
  ruleRow: { flexDirection: 'row', gap: space(3), paddingVertical: space(3), borderBottomWidth: line.row, borderBottomColor: color.black },
  ruleKey: { width: 52, color: color.black, paddingTop: 2 },
  ruleVal: { flex: 1, color: color.black },
  exLabel: { color: color.black, paddingTop: space(6), paddingBottom: space(2) },
  week: { flexDirection: 'row', gap: 4 },
  dayBox: { flex: 1, alignItems: 'center', gap: 4, borderWidth: 2, borderColor: color.black, paddingVertical: space(2) },
  dayRest: { borderColor: color.gray },
  dayV: { ...font.display, fontSize: 18, lineHeight: 22, color: color.black },
  starSpace: { height: 12 },
  exSum: { color: color.black, paddingTop: space(3) },
  mine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space(6), borderTopWidth: line.section, borderTopColor: color.black, paddingTop: space(3) },
  mineNum: { ...font.display, fontSize: 48, lineHeight: 52, color: color.black },
  tabs: { flexDirection: 'row', marginTop: space(8), borderTopWidth: 2, borderTopColor: color.black, borderStyle: 'dashed' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: space(2), borderLeftWidth: 1.5, borderLeftColor: color.black, borderStyle: 'dashed' },
  tabText: { ...font.display, fontSize: 13, lineHeight: 15, textAlign: 'center', color: color.black },
  actions: { marginTop: 'auto', gap: space(3), paddingTop: space(6), paddingBottom: space(6) },
});
