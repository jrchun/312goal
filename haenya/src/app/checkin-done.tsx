import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { BonusStar } from '../components/BonusStar';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { Mochi } from '../components/Mochi';
import { toAvatar } from '../lib/mochi';
import { Rule } from '../components/Rule';
import { SaveImageSheet } from '../components/SaveImageSheet';
import { Screen } from '../components/Screen';
import { DidCardInput, makeDidSquareCard, makeStoryCard } from '../lib/cards';
import { lastCheckin } from '../lib/checkin';
import { countWord, isoWeek, stickerTime } from '../lib/dates';
import { siteUrl } from '../lib/invite';
import { shareCardToKakao } from '../lib/kakao';
import { ordinalWord } from '../lib/korean';
import { displayName, useSession } from '../lib/session';
import { shareImage } from '../lib/share';
import { color, radius, space, type } from '../theme';
import { paceSentence, seasonPace } from '../lib/season';
import { T } from '../copy/checkin-done';

/**
 * 인증 완료 — 올린 사진이 곧 공유 카드. 바로 아래 카톡 던지기와 스토리 저장. (가이드라인 07 · 인증 완료)
 */
export default function CheckinDone() {
  const r = lastCheckin();
  const { profile, membership } = useSession();
  const [story, setStory] = useState<{ blob: Blob; url: string } | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [busy, setBusy] = useState<'kakao' | 'story' | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const input: DidCardInput | null = useMemo(() => {
    if (!r || !membership) return null;
    return {
      photoUrl: r.previewUrl,
      groupName: membership.group.name,
      weekLabel: `W${String(isoWeek(r.check_date)).padStart(2, '0')}`,
      nickname: displayName(profile),
      // 연간 목표만인 그룹: 스티커 숫자는 올해 누적/목표
      weekCount: r.weekly_goal == null ? r.season_count : r.week_count,
      weeklyGoal: r.weekly_goal ?? r.season_goal,
      memo: r.counted
        ? `${r.weekly_goal == null ? T.memoAnnual(r.season_count) : T.memoWeekly(ordinalWord(r.week_count))}${r.bonus ? ' · 2+1' : ''}`
        : T.memoExtra,
      timeLabel: r.takenAt ? stickerTime(r.takenAt) : T.unverified,
    };
  }, [r, membership, profile?.nickname]);

  // 화면에 보여줄 스토리 카드를 미리 만들어 둔다 (보이는 그대로 저장된다)
  useEffect(() => {
    if (!input) return;
    let alive = true;
    makeStoryCard(input)
      .then((blob) => alive && setStory({ blob, url: URL.createObjectURL(blob) }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [input]);

  if (!r) return <Redirect href="/home" />;

  const annual = r.weekly_goal == null;
  const left = annual ? Math.max(0, r.season_goal - r.season_count) : Math.max(0, (r.weekly_goal ?? 0) - r.week_count);
  const title = r.counted ? T.title : T.titleAgain;
  const sentence = !r.counted
    ? T.already
    : annual
      ? left > 0 ? T.annualLeft(left, paceSentence(seasonPace(r.season_count, r.season_goal, r.check_date, r.start_date).diff)) : T.annualDone
      : left > 0 ? T.weeklyLeft(countWord(left)) : T.weeklyDone;

  const toKakao = async () => {
    if (!input) return;
    setBusy('kakao');
    setNotice(null);
    try {
      const square = await makeDidSquareCard(input);
      await shareCardToKakao({
        image: square,
        title: T.shareTitle(input.nickname),
        description: `${input.groupName} · ${annual ? T.year : T.week} ${input.weekCount}/${input.weeklyGoal}`,
        // 그룹 초대 주소: 같은 그룹이면 바로 홈, 아니면 내 자리 고르기
        link: `${siteUrl()}/join/${membership?.group.invite_code ?? ''}`,
        buttonTitle: T.shareButton,
      });
    } catch (e) {
      if (e instanceof Error && e.message === 'CANCELLED') {
        setBusy(null);
        return;
      }
      console.warn('kakao share failed', e);
      setNotice({ text: T.kakaoFailed, tone: 'error' });
    }
    setBusy(null);
  };

  const toStory = async () => {
    if (!story) return;
    setBusy('story');
    setNotice(null);
    const res = await shareImage(story.blob, 'haenya-story.jpg');
    if (res === 'manual') setSheet(story.url);
    setBusy(null);
  };

  return (
    <Screen>
      <View style={styles.cardWrap}>
        <View style={styles.cardBox}>
          <Image source={{ uri: story?.url ?? r.previewUrl }} style={styles.card} resizeMode="cover" />
        </View>
        {/* 그룹에 올라간 내 모찌 (오늘 한 운동) */}
        <View style={styles.mochi}><Mochi avatar={toAvatar(profile?.mochi)} exercise={r.exercise} /></View>
      </View>

      <Text style={[type.rankName, styles.title]}>{title}</Text>
      <Rule />
      {r.bonus ? (
        // 연말 2+1 이벤트: 연속 짝수째 날 (DB가 판정)
        <View style={styles.bonus}>
          <BonusStar size={16} label="2+1" />
          <Text style={[type.sentence, { color: color.black, flex: 1 }]}>{T.bonus}</Text>
        </View>
      ) : null}
      <Text style={[type.sentence, styles.sentence]}>
        {displayName(profile) ? T.who(displayName(profile)) : ''}
        {sentence}
      </Text>
      {r.photoPublic === false ? <Text style={[type.caption, styles.sentence]}>{T.mochiOnly}</Text> : null}
      {!r.date_verified ? (
        <Text style={[type.caption, styles.sentence]}>{T.unverifiedNote}</Text>
      ) : null}

      <View style={styles.actions}>
        {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
        <Button label={T.toKakao} onPress={toKakao} busy={busy === 'kakao'} disabled={!input || !!busy} />
        <Button variant="secondary" label={T.toStory} onPress={toStory} busy={busy === 'story'} disabled={!story || !!busy} />
        <Button variant="text" label={T.later} onPress={() => router.replace('/home')} />
      </View>
      <SaveImageSheet uri={sheet} onClose={() => setSheet(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardWrap: { marginTop: space(4), alignSelf: 'center', width: '78%' },
  mochi: { position: 'absolute', right: -space(6), bottom: -space(5), width: 112, height: 112 },
  cardBox: { width: '100%', backgroundColor: color.black, borderRadius: radius.card, overflow: 'hidden' },
  card: { width: '100%', aspectRatio: 9 / 16 },
  title: { fontSize: 44, lineHeight: 50, color: color.black, paddingTop: space(4), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(3) },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingTop: space(3) },
  actions: { marginTop: 'auto', gap: space(3), paddingVertical: space(5) },
});
