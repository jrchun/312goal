import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { SaveImageSheet } from '../components/SaveImageSheet';
import { makeYearCard } from '../lib/cards';
import { checkDate } from '../lib/dates';
import { displayName, nextRoute, profileComplete, useSession } from '../lib/session';
import { shareImage } from '../lib/share';
import { useHydrated } from '../lib/useHydrated';
import { useScreenFocused } from '../lib/useScreenFocused';
import { cardYear, fetchMyYear, yearPhotoUrls, yearTotal } from '../lib/yearCard';
import { color, layout, space, type } from '../theme';
import { T } from '../copy/year';

/**
 * 나의 1년 카드 (/year, 사용자 결정 2026-12-12). 12월엔 올해, 1월엔 작년, 그 밖엔 올해 지금까지.
 * 홈 확인 창(YearCardAsk)·마이 탭 링크에서 온다. 카드 그림은 lib/cards makeYearCard.
 * 해는 날짜에 따라 바뀌므로 useHydrated 뒤에만 정한다(#418).
 */
export default function YearCard() {
  const s = useSession();
  const focused = useScreenFocused();
  const hydrated = useHydrated();
  const group = s.membership?.group;
  const year = hydrated ? cardYear() ?? Number(checkDate().slice(0, 4)) : null;
  const [state, setState] = useState<'loading' | 'ok' | 'empty' | 'error'>('loading');
  const [card, setCard] = useState<{ blob: Blob; uri: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const name = displayName(s.profile);

  useEffect(() => {
    if (!group || !year || Platform.OS !== 'web') return;
    let alive = true;
    let uri: string | null = null;
    (async () => {
      const y = await fetchMyYear(group.id, year);
      if (!alive) return;
      if (!y || yearTotal(y) === 0) return setState('empty');
      const photos = await yearPhotoUrls(y);
      const today = checkDate();
      const blob = await makeYearCard({
        name,
        year,
        past: Number(today.slice(0, 4)) > year,
        goal: y.goal,
        days: y.days.map((d) => d.d),
        photos,
        legacy: y.legacy,
        bonus: y.bonus,
        today,
      });
      if (!alive) return;
      uri = URL.createObjectURL(blob);
      setCard({ blob, uri });
      setState('ok');
    })().catch(() => alive && setState('error'));
    return () => {
      alive = false;
      if (uri) URL.revokeObjectURL(uri);
    };
  }, [group, year, name]);

  if (focused && !s.loading && (!s.session || !profileComplete(s) || !group)) return <Redirect href={nextRoute(s) as never} />;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const save = async () => {
    if (!card || !year) return;
    setSaving(true);
    const r = await shareImage(card.blob, `haenya-${year}.jpg`).catch(() => 'manual' as const);
    setSaving(false);
    if (r === 'manual') setSheet(card.uri);
    else if (r === 'shared') setNotice(T.saved);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.column}>
        <View style={styles.top}>
          <Text style={[type.label, { color: color.black }]}>{year ? T.head(year) : ''}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={T.close} hitSlop={12} onPress={close} style={styles.x}>
            <Text style={[type.sentence, { color: color.black }]}>✕</Text>
          </Pressable>
        </View>
        <View style={styles.stage}>
          {card ? (
            <Image source={{ uri: card.uri }} style={styles.card} resizeMode="contain" accessibilityLabel={year ? T.head(year) : undefined} />
          ) : (
            <Text style={[type.sentence, { color: color.black }]}>
              {Platform.OS !== 'web' ? T.webOnly : state === 'empty' ? T.empty : state === 'error' ? T.failed : T.loading}
            </Text>
          )}
        </View>
        <View style={styles.bottom}>
          {card ? <Button label={T.save} onPress={save} busy={saving} /> : null}
          {notice ? <Notice>{notice}</Notice> : null}
        </View>
      </View>
      <SaveImageSheet uri={sheet} onClose={() => setSheet(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.cream },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: layout.minTouch },
  x: { minWidth: layout.minTouch, minHeight: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 0 },
  card: { height: '100%', maxWidth: '100%', aspectRatio: 9 / 16 },
  bottom: { gap: space(2), paddingTop: space(3), paddingBottom: space(3), minHeight: 80, justifyContent: 'flex-end' },
});
