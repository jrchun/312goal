import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { checkDate } from '../lib/dates';
import { useSession } from '../lib/session';
import { useHydrated } from '../lib/useHydrated';
import { cardYear, fetchMyYear, markYearAsk, yearAskFor, yearAskSeen, yearTotal } from '../lib/yearCard';
import { color, radius, space, type } from '../theme';
import { Button } from './Button';
import { T } from '../copy/year';

/**
 * 홈 확인 창 "2026년, 나의 1년." (사용자 결정 2026-12-12: 만들어서 사람들이 볼 수 있게 확인 창 띄우기).
 * 12월에 한 번(올해 지금까지), 1월에 한 번(작년 완성본). 그해 기록이 없으면 안 띄운다.
 * ready=false 동안은 띄우지 않는다(첫 주 할 일·요정 처음 만들기와 겹치지 않게).
 * 2026-12-17 이후 가입한 사람에겐 안 띄운다(yearAskFor).
 */
export function YearCardAsk({ ready }: { ready: boolean }) {
  const { membership, session, profile } = useSession();
  const hydrated = useHydrated();
  const [n, setN] = useState<number | null>(null);
  const year = hydrated && Platform.OS === 'web' ? cardYear() : null;
  const gid = membership?.group.id;
  const uid = session?.user.id;
  const old = yearAskFor(profile?.terms_agreed_at);

  useEffect(() => {
    if (!ready || !old || !year || !gid || !uid || yearAskSeen(year, uid)) return;
    let alive = true;
    fetchMyYear(gid, year)
      .then((y) => {
        if (alive && y && yearTotal(y) > 0) setN(yearTotal(y));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ready, old, year, gid, uid]);

  if (n == null || !year || !uid) return null;
  const thisYear = Number(checkDate().slice(0, 4)) === year;
  const close = () => {
    markYearAsk(year, uid);
    setN(null);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <Text style={styles.title}>{T.askTitle(year)}</Text>
          <Text style={[type.sentence, { color: color.black }]}>{T.askLine(n, thisYear)}</Text>
          <View style={styles.buttons}>
            <Button
              label={T.askOpen}
              onPress={() => {
                close();
                router.push('/year');
              }}
            />
            <Button variant="secondary" label={T.askLater} arrow={false} onPress={close} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.scrim, alignItems: 'center', justifyContent: 'center', padding: space(5) },
  box: { width: '100%', maxWidth: 390, gap: space(3), backgroundColor: color.cream, borderRadius: radius.card, padding: space(5) },
  title: { ...type.rankName, color: color.black },
  buttons: { gap: space(2), paddingTop: space(2) },
});
