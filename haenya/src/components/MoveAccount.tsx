/**
 * 웹: 토스로 옮기기 (/move). 토스판은 src/toss/components/MoveAccount.tsx(코드 받기)로 갈아 끼운다.
 * 들어오면 코드를 바로 만들고 [토스에서 열기] = intoss://haenya?move=코드. 안 열리는 브라우저를 위해 코드도 크게 보여 준다.
 */
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Label, Notice } from './Form';
import { Rule } from './Rule';
import { Screen } from './Screen';
import { errorMessage } from '../lib/errors';
import { nextRoute, profileComplete, useSession } from '../lib/session';
import { createMoveCode, isMovedToToss, prettyMoveCode, TOSS_MOVE_OPEN, tossMoveLink, useMovePageVisible } from '../lib/tossMove';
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
  const [copied, setCopied] = useState(false);

  const visible = useMovePageVisible();
  const ready = !!s.session && profileComplete(s) && visible === 'show';
  useEffect(() => {
    if (!ready) return;
    isMovedToToss().then(setMoved, () => setMoved(false));
  }, [ready]);

  const make = async () => {
    setBusy(true);
    setError('');
    try {
      setCode(await createMoveCode());
      setCopied(false);
      setNow(Date.now());
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  };

  // 안 옮겼으면 들어오자마자 코드를 만들어 둔다 → [토스에서 열기] 한 번이면 된다(사용자 요청 2026-12-06: "그냥 누르면 되는 거 아님?")
  // 여는 동작은 사람이 누른 순간에 해야 휴대폰이 토스를 열어 준다. 그래서 코드 만들기만 미리, 열기는 버튼으로.
  const auto = useRef(false);
  useEffect(() => {
    if (moved !== false || auto.current) return;
    auto.current = true;
    make();
  }, [moved]); // eslint-disable-line react-hooks/exhaustive-deps

  // 코드 남은 시간 확인 (10분 지나면 새로 만들게)
  useEffect(() => {
    if (!code) return;
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, [code]);

  if (focused && visible === 'hide') return <Redirect href="/" />;
  if (visible === 'wait') return <Screen>{null}</Screen>;
  if (focused && !s.loading && !ready) return <Redirect href={nextRoute(s) as never} />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const expired = !!code && new Date(code.until).getTime() <= now;


  // 코드 복사 (토스 설정에 붙여 넣기용). 사파리는 누른 순간에 복사해야 해서 기다리는 일 없이 바로
  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.code);
      setCopied(true);
    } catch {
      setError(T.copyFailed);
    }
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
          {/* 코드는 시험용(출시 전 ?preview=1)에만 보인다. 토스 안에 코드 입력칸이 없어서(2026-12-07 검수 반려) 사람은 [토스에서 열기]만 쓴다 */}
          {code && !expired && !TOSS_MOVE_OPEN ? (
            <View style={styles.codeBox}>
              <Label>{T.codeLabel}</Label>
              <Text style={styles.code} selectable>
                {prettyMoveCode(code.code)}
              </Text>
              <Button variant="text" label={copied ? T.copied : T.copy} onPress={copy} />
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
