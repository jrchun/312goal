/**
 * 웹: 토스로 옮기기 (/move). 토스판은 src/toss/components/MoveAccount.tsx(코드 받기)로 갈아 끼운다.
 * 코드를 만들면 [토스에서 열기] = intoss://haenya?move=코드. 안 열리는 브라우저를 위해 코드도 크게 보여 준다.
 */
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Label, Notice } from './Form';
import { Rule } from './Rule';
import { Screen } from './Screen';
import { errorMessage } from '../lib/errors';
import { nextRoute, profileComplete, useSession } from '../lib/session';
import { createMoveCode, isMovedToToss, prettyMoveCode, tossMoveLink } from '../lib/tossMove';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, radius, space, type } from '../theme';
import { T } from '../copy/move';

export function MoveAccount() {
  const s = useSession();
  const focused = useScreenFocused();
  const [moved, setMoved] = useState<boolean | null>(null);
  const [code, setCode] = useState<{ code: string; until: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const ready = !!s.session && profileComplete(s);
  useEffect(() => {
    if (!ready) return;
    isMovedToToss().then(setMoved, () => setMoved(false));
  }, [ready]);

  // 코드 남은 시간 확인 (10분 지나면 새로 만들게)
  useEffect(() => {
    if (!code) return;
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, [code]);

  if (focused && !s.loading && !ready) return <Redirect href={nextRoute(s) as never} />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const expired = !!code && new Date(code.until).getTime() <= now;

  const make = async () => {
    setBusy(true);
    setError('');
    try {
      setCode(await createMoveCode());
      setNow(Date.now());
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  };

  const open = () => {
    if (!code || typeof window === 'undefined') return;
    window.location.href = tossMoveLink(code.code);
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Button variant="text" label={T.back} onPress={back} />
      </View>
      {moved === null ? (
        <Text style={[type.sentence, styles.sentence]}>{T.loading}</Text>
      ) : moved ? (
        <>
          <Text style={styles.title}>{T.movedTitle}</Text>
          <Rule />
          <Text style={[type.sentence, styles.sentence]}>{T.movedLine}</Text>
          <View style={styles.actions}>
            <Button label={T.home} onPress={() => router.replace('/home')} />
          </View>
        </>
      ) : (
        <>
          <Text style={styles.title}>{T.title}</Text>
          <Rule />
          <Text style={[type.sentence, styles.sentence]}>
            {T.line1}
            {'\n'}
            {T.line2}
          </Text>
          {code && !expired ? (
            <View style={styles.codeBox}>
              <Label>{T.codeLabel}</Label>
              <Text style={styles.code} selectable>
                {prettyMoveCode(code.code)}
              </Text>
              <Text style={type.caption}>{T.howTo}</Text>
            </View>
          ) : null}
          <View style={styles.actions}>
            <Notice tone="error">{expired ? T.expired : error}</Notice>
            {code && !expired ? (
              <>
                <Button label={T.open} onPress={open} />
                <Button variant="text" label={T.again} onPress={make} disabled={busy} />
              </>
            ) : (
              <Button label={expired ? T.again : T.make} onPress={make} busy={busy} />
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space(2), alignItems: 'flex-start' },
  title: { ...type.rankName, fontSize: 56, lineHeight: 62, color: color.black, paddingTop: space(4), paddingBottom: space(3) },
  sentence: { color: color.black, paddingTop: space(4) },
  codeBox: { marginTop: space(6), padding: space(4), gap: space(2), backgroundColor: color.surface, borderRadius: radius.card },
  code: { ...type.progress, color: color.black, letterSpacing: 2 },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(6), paddingBottom: space(6) },
});
