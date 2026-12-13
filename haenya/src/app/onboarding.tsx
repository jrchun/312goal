import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Rule } from '../components/Rule';
import { Screen } from '../components/Screen';
import { makeStoryCard } from '../lib/cards';
import { toAvatar } from '../lib/mochi';
import { checkDate, stickerTime, weekShort } from '../lib/dates';
import { siteUrl } from '../lib/invite';
import { displayName, nextRoute, profileComplete, useSession } from '../lib/session';
import { useScreenFocused } from '../lib/useScreenFocused';
import { color, space, type } from '../theme';
import { ONBOARD as T } from '../copy/start';

/**
 * 온보딩 — 합류 직후 0번째 인증: 샘플 사진으로 스티커 카드까지 체험. DB에 기록하지 않는다.
 * (홈 화면 추가는 앱 단계에서 다루기로 해서 뺐다 — 사용자 결정 2026-11-10)
 */
export default function Onboarding() {
  const s = useSession();
  const [card, setCard] = useState<string | null>(null);
  const g = s.membership?.group;

  useEffect(() => {
    if (!g) return;
    let alive = true;
    const today = checkDate();
    makeStoryCard({
      // 웹은 같은 주소의 파일(토스판은 다른 주소에서 받으면 그림이 막혀 카드가 까맣게 나온다)
      photoUrl: `${Platform.OS === 'web' ? '' : siteUrl()}/sample-checkin.jpg`,
      groupName: g.name,
      weekLabel: weekShort(today),
      nickname: displayName(s.profile),
      weekCount: 0,
      weeklyGoal: g.weekly_goal ?? s.membership?.season_goal ?? g.season_goal,
      annual: g.weekly_goal == null,
      tag: T.memo,
      fairy: { avatar: toAvatar(s.profile?.mochi), exercise: 'strength' },
      timeLabel: stickerTime(new Date()),
    })
      .then((b) => alive && setCard(URL.createObjectURL(b)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [g, s.profile]);

  const focused = useScreenFocused();
  if (focused && !s.loading && (!s.session || !profileComplete(s) || !s.membership)) return <Redirect href={nextRoute(s) as never} />;

  // 버튼은 화면 아래에 붙인다 (카드 때문에 첫 화면 밖으로 밀렸다)
  return (
    <Screen
      footer={
        <>
          {/* 주 버튼 = 진짜 첫 인증, 보조 = 홈으로 (예전엔 "시작하기"가 무엇을 하는지 알 수 없었다) */}
          <Button label={T.real} onPress={() => router.replace('/checkin')} />
          <Button variant="secondary" label={T.start} onPress={() => router.replace('/home')} />
        </>
      }
    >
      <Text style={styles.title}>{T.title}</Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>{T.line}</Text>
      <View style={styles.cardBox}>
        {card ? <Image source={{ uri: card }} style={styles.card} resizeMode="cover" /> : <View style={styles.card} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.rankName, fontSize: 56, lineHeight: 58, color: color.black, paddingTop: space(4), paddingBottom: space(3) },
  sentence: { color: color.black, paddingTop: space(4) },
  cardBox: { marginTop: space(4), marginBottom: space(4), alignSelf: 'center', width: '52%', backgroundColor: color.black },
  card: { width: '100%', aspectRatio: 9 / 16 },
});
