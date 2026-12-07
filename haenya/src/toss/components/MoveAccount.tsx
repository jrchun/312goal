/**
 * 토스판: 기록 가져오기 (/move). 원래(웹판): src/components/MoveAccount.tsx (코드 만들기)
 * 웹에서 [토스에서 열기] → intoss://haenya?move=코드 → 첫 화면이 /move?code= 로 보낸다. 들어오면 바로 누구 기록인지 보여 주고 [가져오기].
 * 2026-12-07 검수 반려("토스 로그인 외 자체 로그인 금지") 뒤: 토스 안에서 코드를 입력하는 칸·설정 메뉴는 없앴다(링크로만).
 * 가져오면 지금 토스 계정은 지워지고, 토스 자동 로그인이 웹 계정으로 들어간다(/api/toss-login, DB toss_links).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Form';
import { Screen } from '../../components/Screen';
import { removeAllMyPhotos } from '../../lib/account';
import { isTossEmail } from '../../lib/accounts';
import { errorMessage } from '../../lib/errors';
import { nextRoute, useSession } from '../../lib/session';
import { linkTossAccount, normalizeMoveCode, previewMove, type MovePreview } from '../../lib/tossMove';
import { color, radius, space, type } from '../../theme';
import { signInWithToss } from '../auth';
import { T } from '../copy/moveIn';

export function MoveAccount() {
  const s = useSession();
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<MovePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [read, setRead] = useState(false);

  // 주소의 코드는 화면이 뜬 뒤에 읽는다(미리 만든 HTML과 첫 화면이 달라지지 않게)
  useEffect(() => {
    if (typeof params.code === 'string') setCode(normalizeMoveCode(params.code));
    setRead(true);
  }, [params.code]);

  const email = s.session?.user.email;
  const alreadyMoved = !!s.session && !isTossEmail(email);

  // 링크로 들어오면 바로 누구 기록인지 확인한다(입력칸 없음)
  const checked = useRef('');
  useEffect(() => {
    if (code.length !== 8 || !s.session || alreadyMoved || checked.current === code) return;
    checked.current = code;
    setBusy(true);
    setError('');
    previewMove(code)
      .then(setPreview, (e) => setError(errorMessage(e)))
      .finally(() => setBusy(false));
  }, [code, s.session, alreadyMoved]);

  const confirm = async () => {
    const uid = s.session?.user.id;
    if (!uid) return;
    setBusy(true);
    setError('');
    try {
      await linkTossAccount(code, () => removeAllMyPhotos(s.membership?.group.id ?? null, uid));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
      return;
    }
    // 지금 계정은 지워졌다 → 토스로 다시 로그인하면 예전(웹) 계정으로 들어간다
    try {
      await signInWithToss();
      const next = await s.refresh();
      router.replace(nextRoute(next) as never);
    } catch {
      setError(T.loginFailed);
      setBusy(false);
    }
  };

  const retryLogin = async () => {
    setBusy(true);
    setError('');
    try {
      await signInWithToss();
      await s.refresh();
    } catch {
      setError(T.loginFailed);
    }
    setBusy(false);
  };

  return (
    <Screen>
      <Text style={styles.title}>{T.title}</Text>
      {alreadyMoved && !busy ? (
        <>
          <Text style={[type.sentence, styles.sentence]}>{T.already}</Text>
          <View style={styles.actions}>
            <Button label={T.home} onPress={() => router.replace(nextRoute(s) as never)} />
          </View>
        </>
      ) : (
        <>
          <Text style={[type.sentence, styles.sentence]}>{T.line}</Text>
          {preview ? (
            <View style={styles.box}>
              <Text style={[type.sentence, styles.whose]}>{T.whose(preview.display_name, preview.group_name)}</Text>
              <Text style={type.caption}>{preview.my_checkins > 0 ? T.lose(preview.my_checkins) : T.loseNone}</Text>
            </View>
          ) : read && code.length !== 8 ? (
            <Text style={[type.caption, styles.sentence]}>{T.noLink}</Text>
          ) : busy ? (
            <Text style={[type.caption, styles.sentence]}>{T.checking}</Text>
          ) : null}
          <View style={styles.actions}>
            <Notice tone="error">{error}</Notice>
            {!s.loading && !s.session && !busy ? (
              <Button label={T.retry} onPress={retryLogin} />
            ) : preview ? (
              <>
                <Button label={T.confirm} onPress={confirm} busy={busy} />
                <Button variant="text" label={T.cancel} onPress={() => router.replace(nextRoute(s) as never)} disabled={busy} />
              </>
            ) : read && !busy ? (
              <Button label={T.home} onPress={() => router.replace(nextRoute(s) as never)} />
            ) : null}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, color: color.black, paddingTop: space(6), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(2) },
  box: { marginTop: space(6), padding: space(4), gap: space(2), backgroundColor: color.surface, borderRadius: radius.card },
  whose: { color: color.black },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(6), paddingBottom: space(4) },
});
