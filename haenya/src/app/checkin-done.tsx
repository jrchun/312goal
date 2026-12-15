import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BonusStar } from '../components/BonusStar';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { toAvatar } from '../lib/mochi';
import { Rule } from '../components/Rule';
import { SaveImageSheet } from '../components/SaveImageSheet';
import { Screen } from '../components/Screen';
import { DidCardInput, makeDidSquareCard, makeStoryCard } from '../lib/cards';
import { lastCheckin } from '../lib/checkin';
import { setCheckinPhotoPublic } from '../lib/account';
import { countWord, stickerTime, weekShort } from '../lib/dates';
import { siteUrl } from '../lib/invite';
import { shareCardToKakao } from '../lib/kakao';
import { displayName, useSession } from '../lib/session';
import { shareImage } from '../lib/share';
import { IS_TOSS } from '../lib/target';
import { shareToThreads } from '../lib/threads';
import { color, font, layout, radius, space, type } from '../theme';
import { paceSentence, seasonPace } from '../lib/season';
import { T } from '../copy/checkin-done';

/**
 * 인증 완료 — 올린 사진이 곧 공유 카드. 바로 아래 카톡 던지기와 스토리 저장. (가이드라인 07 · 인증 완료)
 */
export default function CheckinDone() {
  const r = lastCheckin();
  const { profile, membership } = useSession();
  const [story, setStory] = useState<{ blob: Blob; url: string } | null>(null);
  const [sheet, setSheet] = useState<{ uri: string; text?: string } | null>(null);
  const [busy, setBusy] = useState<'kakao' | 'story' | 'threads' | null>(null);
  // 찍을 때 '사진 숨김'을 깜빡했으면 여기서 바꾼다 (그룹·공유 카드 둘 다, 2026-12-15)
  const [hidden, setHidden] = useState(r?.photoPublic === false);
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
      // 보통은 없음. 2+1 보너스·횟수 안 드는 한 장만 날짜 줄 뒤에 덧붙인다 (2026-12-14 카드 정리)
      tag: r.counted ? (r.bonus ? '2+1' : undefined) : T.memoExtra,
      fairy: { avatar: toAvatar(profile?.mochi), exercise: r.exercise },
      // 사진을 나만 보기로 올렸으면 카드(스토리·카톡)에도 사진 대신 요정만
      hidePhoto: hidden,
      timeLabel: r.takenAt ? stickerTime(r.takenAt) : T.unverified,
    };
  }, [r, membership, profile?.nickname, profile?.mochi, hidden]);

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
  // 사진을 숨긴 인증은 카드 자체가 요정 카드라 옆에 따로 세우지 않는다 (2026-12-14)
  const cardH = Math.max(240, Math.min(colW * 16 / 9, (win.height || 844) - CHROME));
  // 카드 옆 빈칸에 '사진 숨기기' 스위치. 양옆이 SIDE보다 좁으면(키 큰 폰) 카드를 왼쪽에 붙이고 오른쪽만 비운다
  const cardFull = Math.round(cardH * 9 / 16);
  const centered = (colW - cardFull) / 2 >= SIDE;
  const cardW = centered ? cardFull : Math.min(cardFull, colW - SIDE);
  const cardHFit = Math.round(cardW * 16 / 9);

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
    if (res === 'manual') setSheet({ uri: story.url });
    setBusy(null);
  };

  // 스레드: 같은 카드(사진 숨김이면 캐릭터 카드) + 공개용 한 줄. 웹만 (토스판은 숨김)
  const toggleHidden = async () => {
    if (!r || busy) return;
    const next = !hidden;
    setHidden(next);
    setNotice(null);
    try {
      await setCheckinPhotoPublic(r.checkin_id, !next);
    } catch (e) {
      console.warn('photo public toggle failed', e);
      setHidden(!next);
      setNotice({ text: T.hideFailed, tone: 'error' });
    }
  };

  const toThreads = async () => {
    if (!story || !input) return;
    setBusy('threads');
    setNotice(null);
    const count = `${annual ? T.year : T.week} ${input.weekCount}/${input.weeklyGoal}`;
    const res = await shareToThreads(story.blob, T.threadsText(count, siteUrl()));
    if (res === 'manual') setSheet({ uri: story.url, text: T.threadsSave });
    setBusy(null);
  };

  return (
    <Screen
      footer={
        <>
          {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
          <Button label={T.toKakao} onPress={toKakao} busy={busy === 'kakao'} disabled={!input || !!busy} />
          {IS_TOSS ? (
            <Button variant="secondary" label={T.toStory} onPress={toStory} busy={busy === 'story'} disabled={!story || !!busy} />
          ) : (
            // 인스타·스레드 나란히 (버튼 줄 수를 늘리지 않아 카드 크기 그대로)
            <View style={styles.pair}>
              <View style={styles.half}>
                <Button variant="secondary" label={T.toStory} onPress={toStory} busy={busy === 'story'} disabled={!story || !!busy} />
              </View>
              <View style={styles.half}>
                <Button variant="secondary" label={T.toThreads} onPress={toThreads} busy={busy === 'threads'} disabled={!story || !input || !!busy} />
              </View>
            </View>
          )}
        </>
      }
    >
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={T.later} hitSlop={8} onPress={() => router.replace('/home')} style={styles.x}>
          <Text style={styles.xText}>✕</Text>
        </Pressable>
      </View>
      <View style={[styles.cardRow, !centered && { justifyContent: 'flex-start' }]}>
        <View style={[styles.cardBox, { width: cardW, height: cardHFit }]}>
          {Platform.OS === 'web' && !web ? null : (
            <Image source={{ uri: story?.url ?? r.previewUrl }} style={styles.card} resizeMode="cover" />
          )}
        </View>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: hidden }}
          accessibilityLabel={T.hideToggle}
          onPress={toggleHidden}
          style={[styles.side, { width: centered ? (colW - cardW) / 2 : colW - cardW }]}
        >
          <Text style={styles.sideText}>{T.hideToggle}</Text>
          <View style={[styles.sw, hidden && styles.swOn]}>
            <View style={[styles.knob, hidden && styles.knobOn]} />
          </View>
        </Pressable>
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
      {hidden ? <Text style={[type.caption, styles.sentence]}>{T.mochiOnly}</Text> : null}
      {!r.date_verified ? (
        <Text style={[type.caption, styles.sentence]}>{T.unverifiedNote}</Text>
      ) : null}

      <SaveImageSheet uri={sheet?.uri ?? null} text={sheet?.text} onClose={() => setSheet(null)} />
    </Screen>
  );
}

/** 카드 말고 화면에 있는 것들의 높이 합(✕ 줄·제목·문장·아래 버튼 두 개, 여유 포함) */
const CHROME = 380;
/** 카드 양옆 빈칸 최소 너비 ('사진 숨기기' 글자 + 스위치) */
const SIDE = 84;

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  xText: { ...font.bodyBold, fontSize: 20, color: color.black },
  cardRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: space(2) },
  cardBox: { backgroundColor: color.black, borderRadius: radius.card, overflow: 'hidden' },
  card: { width: '100%', height: '100%' },
  title: { fontSize: 44, lineHeight: 50, color: color.black, paddingTop: space(3), paddingBottom: space(2) },
  sentence: { color: color.black, paddingTop: space(3) },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingTop: space(3) },
  pair: { flexDirection: 'row', gap: space(2) },
  side: { position: 'absolute', right: 0, bottom: 0, minHeight: layout.minTouch, alignItems: 'center', gap: space(1.5), paddingVertical: space(1) },
  sideText: { ...font.body, fontSize: 13, color: color.black },
  sw: { width: 50, height: 30, borderRadius: 15, backgroundColor: color.line, padding: 3 },
  swOn: { backgroundColor: color.black },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: color.paper },
  knobOn: { marginLeft: 20, backgroundColor: color.cream },
  half: { flex: 1 },
});
