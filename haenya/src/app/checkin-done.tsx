import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
import { countWord, stickerTime, weekShort } from '../lib/dates';
import { siteUrl } from '../lib/invite';
import { shareCardToKakao } from '../lib/kakao';
import { ordinalWord } from '../lib/korean';
import { displayName, useSession } from '../lib/session';
import { shareImage } from '../lib/share';
import { color, font, layout, radius, space, type } from '../theme';
import { paceSentence, seasonPace } from '../lib/season';
import { askPush, PUSH_ASK } from '../lib/push';
import { getPref, setPref } from '../lib/prefs';
import { supabase } from '../lib/supabase';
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
      weekLabel: weekShort(r.check_date),
      nickname: displayName(profile),
      // 연간 목표만인 그룹: 스티커 숫자는 올해 누적/목표
      weekCount: r.weekly_goal == null ? r.season_count : r.week_count,
      weeklyGoal: r.weekly_goal ?? r.season_goal,
      annual: r.weekly_goal == null,
      memo: r.counted
        ? `${r.weekly_goal == null ? T.memoAnnual(r.season_count) : T.memoWeekly(ordinalWord(r.week_count))}${r.bonus ? ' · 2+1' : ''}`
        : T.memoExtra,
      timeLabel: r.takenAt ? stickerTime(r.takenAt) : T.unverified,
    };
  }, [r, membership, profile?.nickname]);

  // 토스판: 찌르기 알림 동의를 한 번 묻는다 (사람마다 한 번, 이미 켰으면 안 묻는다. 들어오자마자 창을 띄우지 않으려고 인증 뒤에)
  useEffect(() => {
    const uid = profile?.id;
    if (!PUSH_ASK || !uid || !r?.counted || getPref(`push-asked:${uid}`)) return;
    let alive = true;
    const t = setTimeout(async () => {
      const { data: on } = await supabase.rpc('toss_push_on');
      if (!alive || on) return;
      setPref(`push-asked:${uid}`, '1');
      askPush().catch(() => undefined);
    }, 1200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [profile?.id, r?.counted]);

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

  // 카드 크기를 화면 높이에 맞춘다: 아래 버튼 두 개까지 첫 화면에 들어오게 (390×692에서 확인, 2026-12-03).
  // 웹은 미리 그려 둔 페이지와 크기가 다를 수 있어 창 크기를 읽은 뒤에 정한다(인증 화면과 같은 방식)
  const native = useWindowDimensions();
  const [web, setWeb] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const f = () => setWeb({ w: window.innerWidth, h: window.innerHeight });
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  const win = web ? { width: web.w, height: web.h } : native;
  const colW = Math.min(win.width || layout.maxWidth, layout.maxWidth) - layout.gutter * 2;
  // 요정은 카드 옆(오른쪽 아래)에 따로 선다 → 카드 오른쪽 아래 "너도 했냐" 스티커를 가리지 않는다
  // 요정은 사진을 숨긴 인증에만 (공개면 예전처럼 카드만 — 사용자 요청 2026-12-03)
  const showMochi = r?.photoPublic === false;
  const cardH = Math.max(240, Math.min((colW - (showMochi ? MOCHI + space(2) : 0)) * 16 / 9, (win.height || 844) - CHROME));
  const cardW = Math.round(cardH * 9 / 16);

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
    <Screen
      footer={
        <>
          {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
          <Button label={T.toKakao} onPress={toKakao} busy={busy === 'kakao'} disabled={!input || !!busy} />
          <Button variant="secondary" label={T.toStory} onPress={toStory} busy={busy === 'story'} disabled={!story || !!busy} />
        </>
      }
    >
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={T.later} hitSlop={8} onPress={() => router.replace('/home')} style={styles.x}>
          <Text style={styles.xText}>✕</Text>
        </Pressable>
      </View>
      <View style={styles.cardRow}>
        <View style={[styles.cardBox, { width: cardW, height: cardH }]}>
          {Platform.OS === 'web' && !web ? null : (
            <Image source={{ uri: story?.url ?? r.previewUrl }} style={styles.card} resizeMode="cover" />
          )}
        </View>
        {/* 사진을 숨겼으면 그룹에 올라간 내 요정 (오늘 한 운동) */}
        {showMochi ? <View style={styles.mochi}><Mochi avatar={toAvatar(profile?.mochi)} exercise={r.exercise} size={MOCHI} /></View> : null}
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

      <SaveImageSheet uri={sheet} onClose={() => setSheet(null)} />
    </Screen>
  );
}

/** 요정 칸 크기 */
const MOCHI = 96;
/** 카드 말고 화면에 있는 것들의 높이 합(✕ 줄·제목·문장·아래 버튼 두 개, 여유 포함) */
const CHROME = 380;

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  xText: { ...font.bodyBold, fontSize: 20, color: color.black },
  cardRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: space(2) },
  mochi: { width: MOCHI, height: MOCHI },
  cardBox: { backgroundColor: color.black, borderRadius: radius.card, overflow: 'hidden' },
  card: { width: '100%', height: '100%' },
  title: { fontSize: 44, lineHeight: 50, color: color.black, paddingTop: space(3), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(3) },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingTop: space(3) },
});
