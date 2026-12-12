import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
import { useHydrated } from '../lib/useHydrated';
import { shareImage } from '../lib/share';
import { MyTab, myKey } from '../lib/tabData';
import { color, font, layout, line, space, type } from '../theme';
import { T } from '../copy/event';

const RULES = T.rules;

/**
 * 연말 2+1 이벤트 (사용자 요청 2026-12-01) — 헬스장 전단처럼.
 * 한 문장: "이틀 연속 하면 하나 더 준다." 로그인 없이도 볼 수 있다(카톡으로 받은 사람).
 * 아래 버튼까지 한 화면에 (아이폰 Safari 보이는 높이 약 690px 기준, 사용자 요청 2026-12-01)
 */
export default function EventPage() {
  const s = useSession();
  const group = s.membership?.group;
  const uid = s.session?.user.id;
  const my = useCache<MyTab>(group && uid ? myKey(group.id, uid) : null);
  // 날짜로 바뀌는 D-day 글자는 화면이 뜬 뒤에만(미리 만든 HTML은 빌드한 날 기준이라 #418이 났다, 2026-12-12)
  const hydrated = useHydrated();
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
        title: T.shareTitle,
        description: T.shareDescription,
        link: `${siteUrl()}/event`,
        buttonTitle: T.shareButton,
      });
    } catch (e) {
      if (!(e instanceof Error && e.message === 'CANCELLED')) {
        // 카톡이 안 열리면 포스터를 저장해서 직접 보내게
        if (card && (await shareImage(card, 'haenya-2plus1.jpg')) === 'manual') setSheet(URL.createObjectURL(card));
        else if (!card) setNotice(T.cardFailed);
      }
    }
    setBusy(false);
  };

  return (
    <Screen>
      {/* 빨강 머리: 거대한 2+1 */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroLabel}>{T.heroLabel}</Text>
          <View style={styles.dday}>
            <Text style={styles.ddayText}>{!hydrated ? ' ' : over ? T.over : on ? `D-${left - 1 === 0 ? 'DAY' : left - 1}` : T.soon}</Text>
          </View>
        </View>
        <View style={styles.heroRule} />
        <Text style={styles.big}>2+1</Text>
        <View style={styles.lineRow}>
          <Text style={styles.heroLine}>{T.heroLine}</Text>
          <View style={styles.starSticker}><Text style={styles.starBig}>★</Text></View>
        </View>
      </View>

      {/* 정가 → 이벤트가 */}
      <View style={styles.priceRow}>
        <Text style={[type.label, styles.priceLabel]}>{T.priceLabel}</Text>
        <Text style={styles.priceOld}>{T.priceOld}</Text>
        <Text style={styles.priceArrow}>→</Text>
        <Text style={styles.priceNew}>{T.priceNew}</Text>
      </View>
      <Rule />

      {RULES.map(([k, v]) => (
        <View key={k} style={styles.ruleRow}>
          <Text style={[type.label, styles.ruleKey]}>{k}</Text>
          <Text style={[type.sentence, styles.ruleVal]}>{v}</Text>
        </View>
      ))}

      {/* 멤버: 떼어 가는 전단 꼬리 자리에 내 보너스 (같은 높이라 한 화면 유지) */}
      {member && my?.bonus != null ? (
        <View style={styles.mine}>
          <Text style={[type.label, { color: color.black }]}>{T.myBonus}</Text>
          <Text style={styles.mineNum}>+{my.bonus}</Text>
        </View>
      ) : (
        <View style={styles.tabs}>
          {Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={[styles.tab, i === 0 && { borderLeftWidth: 0 }]}>
              <Text style={styles.tabText}>{T.tab}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <Notice tone="error">{notice}</Notice>
        {hydrated && over ? (
          <Text style={[type.sentence, { color: color.black }]}>{T.ended}</Text>
        ) : (
          <Button label={T.share} onPress={share} busy={busy} />
        )}
        {member ? (
          <Button variant="secondary" label={T.home} onPress={() => router.replace('/home')} />
        ) : (
          <Button variant="secondary" label={T.start} onPress={() => router.replace('/')} />
        )}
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
    paddingTop: space(3),
    paddingBottom: space(4),
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { ...font.bodyBold, fontSize: 13, letterSpacing: 1, color: color.black },
  dday: { backgroundColor: color.cream, paddingHorizontal: space(2), paddingVertical: 1, transform: [{ rotate: '2deg' }] },
  ddayText: { ...font.display, fontSize: 20, lineHeight: 24, color: color.black },
  heroRule: { height: line.section, backgroundColor: color.line, marginTop: space(2) },
  // 웹은 글자 크기 자동 맞춤이 안 돼서 고정
  big: { ...font.display, fontSize: 150, lineHeight: 150 * 0.82, letterSpacing: -6, color: color.black, paddingTop: space(4), marginLeft: -3 },
  lineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  heroLine: { ...font.display, fontSize: 30, lineHeight: 31, color: color.black },
  starSticker: {
    backgroundColor: color.black,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  starBig: { fontSize: 40, lineHeight: 46, color: color.gold },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2) },
  priceLabel: { color: color.black, lineHeight: 16, marginRight: 'auto' },
  priceOld: {
    ...font.display,
    fontSize: 40,
    lineHeight: 48,
    color: color.gray,
    textDecorationLine: 'line-through',
    textDecorationColor: color.red,
  },
  priceArrow: { ...font.display, fontSize: 28, lineHeight: 48, color: color.black },
  priceNew: { ...font.display, fontSize: 64, lineHeight: 66, color: color.red },
  ruleRow: { flexDirection: 'row', alignItems: 'baseline', gap: space(3), paddingVertical: space(2), borderBottomWidth: line.row, borderBottomColor: color.line },
  ruleKey: { width: 48, color: color.black },
  ruleVal: { flex: 1, color: color.black, lineHeight: 18 },
  mine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space(3), height: 38 },
  mineNum: { ...font.display, fontSize: 32, lineHeight: 36, color: color.black },
  tabs: { flexDirection: 'row', marginTop: space(3), borderTopWidth: 2, borderTopColor: color.black, borderStyle: 'dashed' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: space(1), borderLeftWidth: 1.5, borderLeftColor: color.black, borderStyle: 'dashed' },
  tabText: { ...font.display, fontSize: 12, lineHeight: 14, textAlign: 'center', color: color.black },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(3), paddingBottom: space(4) },
});
