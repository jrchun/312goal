/**
 * 토스판 첫 화면 (/). 원래: src/components/Landing.tsx
 * - 토스 링크(intoss://haenya?join=코드, ?go=event, ?move=코드, ?poked=찌른 사람 id)는 첫 화면(/?…)으로 열린다 → 그 화면으로.
 * - 보통은 토스 자동 로그인이 끝나는 동안만 잠깐 보이고, 로그인되면 갈 곳으로 간다.
 * - 이름·약관을 아직 안 정한 사람(처음 온 사람)은 예시 그룹 둘러보기(/tour)로. 이름·약관은 거기서 버튼을 누를 때 묻는다
 *   (2026-12-11 토스 피드백 "로그인·동의 없이도 앱을 둘러볼 수 있게". 예전 소개 한 장 TossIntro를 대신함)
 * - 자동 로그인이 안 됐을 때만 [시작하기]로 다시 (들어오자마자 창을 띄우지 않는다: 앱인토스 규칙).
 * - 가운데는 예시 인증샷 대신 회색 칸 안에서 기본 했나요정이 달린다(2026-12-12 사용자 결정: 처음 여는 화면이라 캐릭터가 맞다).
 *   요정 크기는 칸에 맞춰 120의 배수(240 또는 120)로만(도트 정수 배율 규칙).
 */
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Form';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { Mochi } from '../../components/Mochi';
import { DEFAULT_AVATAR, wallColor } from '../../lib/mochi';
import { nextRoute, profileComplete, useSession } from '../../lib/session';
import { useScreenFocused } from '../../lib/useScreenFocused';
import { color, radius, space, type } from '../../theme';
import { signInWithToss } from '../auth';
import { BRAND } from '../copy/components';
import { fitHeadline } from '../../lib/fit';
import { normalizeMoveCode } from '../../lib/tossMove';

export function Landing() {
  const s = useSession();
  const focused = useScreenFocused();
  // 토스 링크로 들어온 곳: ?join=코드(초대), ?go=event(연말 이벤트 포스터) — src/toss/lib/kakao.ts tossQueryFor
  // ?move=코드(웹에서 쓰던 기록 가져오기 — src/lib/tossMove.ts tossMoveLink)
  // ?poked=찌른 사람 id(찌르기 알림을 눌렀을 때 — functions/api/nudge-push.ts). 값이 없거나 이상해도 /poked(가장 최근 찌른 사람)로
  const { join, go, move, poked } = useLocalSearchParams<{ join?: string; go?: string; move?: string; poked?: string }>();
  const pokedFrom = typeof poked === 'string' ? (/^[0-9a-f-]{36}$/i.test(poked) ? poked : '') : null;
  const moveCode = typeof move === 'string' ? normalizeMoveCode(move) : '';
  const joinCode = typeof join === 'string' && /^[A-Za-z0-9]{4,16}$/.test(join) ? join.toUpperCase() : '';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (focused && joinCode) return <Redirect href={`/join/${joinCode}` as never} />;
  if (focused && go === 'event') return <Redirect href="/event" />;
  if (focused && moveCode.length === 8) return <Redirect href={`/move?code=${moveCode}` as never} />;
  // 처음 온 사람(이름 아직 안 정함, 또는 자동 로그인이 안 됨)은 예시 그룹부터 둘러본다
  if (focused && !s.loading && (!s.session || !profileComplete(s)) && pokedFrom === null) return <Redirect href="/tour" />;
  if (focused && !s.loading && s.session && pokedFrom !== null && profileComplete(s) && s.membership) {
    return <Redirect href={(pokedFrom ? `/poked?from=${pokedFrom}` : '/poked') as never} />;
  }
  if (focused && !s.loading && s.session) return <Redirect href={nextRoute(s) as never} />;

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      await signInWithToss();
      await s.refresh();
    } catch {
      setError('토스에서 확인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.');
    }
    setBusy(false);
  };

  return (
    <Screen>
      <Text style={[type.headline, styles.headline, fitHeadline(BRAND)]} adjustsFontSizeToFit numberOfLines={1}>
        {BRAND}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        친구들과 운동 인증을 해요.{'\n'}사진 한 장이면 끝나요.{'\n'}안 하면 친구가 찔러요.
      </Text>
      <RunningFairy />
      <View style={styles.actions}>
        <Notice tone="error">{error}</Notice>
        <Button label="시작하기" onPress={start} busy={busy || s.loading} />
      </View>
    </Screen>
  );
}

/** 회색 칸 안에서 달리는 기본 요정. 칸 크기를 잰 뒤 들어가는 가장 큰 120의 배수(최대 240)로 그린다. */
function RunningFairy() {
  const [size, setSize] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize(Math.min(height, width) >= 240 ? 240 : 120);
  };
  return (
    <View style={styles.fairyBox} onLayout={onLayout} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {size ? <Mochi avatar={DEFAULT_AVATAR} exercise="run" size={size} crop="square" motion /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fairyBox: {
    flex: 1,
    minHeight: 180,
    maxHeight: 360,
    marginTop: space(5),
    borderRadius: radius.card,
    backgroundColor: wallColor(DEFAULT_AVATAR),
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  headline: { color: color.red, paddingTop: space(8), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(4) },
  actions: { marginTop: 'auto', gap: space(2), paddingTop: space(5), paddingBottom: space(4) },
});
