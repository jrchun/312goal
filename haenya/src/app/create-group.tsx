import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Screen } from '../components/Screen';
import { errorMessage } from '../lib/errors';
import { displayName, isGuest, profileComplete, useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { useScreenFocused } from '../lib/useScreenFocused';
import { firstRunRoute } from '../lib/mochiIntro';
import { color, space, type } from '../theme';
import { CREATE as T } from '../copy/start';

/**
 * 내 그룹 자동으로 만들기 (/create-group). 그룹 만들기 화면은 없앴다(사용자 결정 2026-12-04):
 * 그룹이 없는 사람(처음 온 사람·그룹을 나간 사람)이 오면 "민지네 그룹"을 바로 만들고 요정 만들기·0번째 인증으로(2026-12-12, 초대받은 사람과 같은 흐름).
 * 그룹 이름은 설정에서, 친구 초대는 홈 "첫 주 할 일"에서. 목표는 DB가 정한다(주 3회 · 올해 150, 남은 날만큼).
 * 그룹은 초대 링크로만 들어갈 수 있다(사진을 같이 보니까).
 */
export default function CreateGroup() {
  const s = useSession();
  // 첫 화면에서 고른 길(2026-12-19): 정해진 두 곳만
  const { next } = useLocalSearchParams<{ next?: string }>();
  const go = next === '/checkin' || next === '/home' ? next : null;
  const focused = useScreenFocused();
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  const making = useRef(false);
  const ready = focused && !s.loading && !!s.session && profileComplete(s) && !s.membership;

  useEffect(() => {
    if (!ready || making.current) return;
    making.current = true;
    (async () => {
      setError('');
      const { error: e } = await supabase.rpc('create_group', { p_name: (isGuest(s) ? T.guestGroup : T.autoName(displayName(s.profile))).slice(0, 20) });
      if (e) {
        setError(errorMessage(e));
        making.current = false;
        return;
      }
      const state = await s.refresh();
      // 이름 전 손님(2026-12-17)은 "내 그룹" → 이름을 정하면 "성우네 그룹"으로(saveMyName)
      // 그룹을 막 만든 사람도 초대받은 사람과 같은 첫 흐름(요정 → 0번째 인증) (2026-12-12)
      router.replace((go ?? firstRunRoute(state.profile, isGuest(state))) as never);
    })();
  }, [ready, tries, s, go]);

  if (focused && !s.loading && (!s.session || !profileComplete(s))) return <Redirect href="/login?next=/create-group" />;
  if (focused && !s.loading && s.membership) return <Redirect href="/home" />;

  return (
    <Screen>
      <View style={styles.box}>
        {error ? (
          <>
            <Notice tone="error">{error}</Notice>
            <Button label={T.retry} onPress={() => setTries((n) => n + 1)} />
          </>
        ) : (
          <Text style={[type.sentence, { color: color.black }]}>{T.preparing}</Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, justifyContent: 'center', gap: space(4) },
});
