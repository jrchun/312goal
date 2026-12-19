import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BonusStar } from '../components/BonusStar';
import { Button } from '../components/Button';
import { Notice } from '../components/Form';
import { toAvatar } from '../lib/mochi';
import { SaveImageSheet } from '../components/SaveImageSheet';
import { Screen } from '../components/Screen';
import { DidCardInput, makeDidSquareCard, makeStoryCard } from '../lib/cards';
import { lastCheckin } from '../lib/checkin';
import { saveMyName, setCheckinPhotoPublic } from '../lib/account';
import { stickerTime, weekShort } from '../lib/dates';
import { inviteUrl, siteUrl } from '../lib/invite';
import { createInvite } from '../lib/inviteToken';
import { setPref } from '../lib/prefs';
import { loadGroupTab } from '../lib/tabData';
import { shareCardToKakao } from '../lib/kakao';
import { displayName, isGuest, useSession } from '../lib/session';
import { NameField, type Name } from '../components/NameField';
import { errorMessage } from '../lib/errors';
import { funnelStep } from '../lib/funnel';
import { track } from '../lib/track';
import { useCache } from '../lib/cache';
import { leagueKey, loadLeague, type League } from '../lib/league';
import { CREATE } from '../copy/start';
import { SIGNUP } from '../copy/signup';
import { shareImage } from '../lib/share';
import { SvgXml } from 'react-native-svg';
import { color, font, layout, radius, space, type } from '../theme';
import { T } from '../copy/checkin-done';

/**
 * 인증 완료 — 올린 사진이 곧 공유 카드. 바로 아래 카톡 던지기와 스토리 저장. (가이드라인 07 · 인증 완료)
 */
export default function CheckinDone() {
  const r = lastCheckin();
  const sess = useSession();
  const { profile, membership } = sess;
  // 이름 전 손님(2026-12-19 가입 흐름): 사진은 이미 남았다 → 카드 아래 이름 한 칸. 저장하면 보통 완료 화면(카톡 던지기)
  const guest = isGuest(sess);
  const [name, setName] = useState<Name | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const uid = sess.session?.user.id;
  const league = useCache<League>(uid ? leagueKey(uid) : null);
  useEffect(() => {
    if (!uid) return;
    loadLeague(uid).catch(() => undefined);
  }, [uid, saved]);
  const myRank = league?.rows.find((x) => x.is_me)?.rank ?? null;
  const asked = useRef(false);
  useEffect(() => {
    if (guest && !asked.current) {
      asked.current = true;
      funnelStep('login');
    }
  }, [guest]);
  const [story, setStory] = useState<{ blob: Blob; url: string } | null>(null);
  const [sheet, setSheet] = useState<{ uri: string; text?: string } | null>(null);
  const [busy, setBusy] = useState<'kakao' | 'share' | null>(null);
  // 찍을 때 '사진 숨김'을 깜빡했으면 여기서 바꾼다 (그룹·공유 카드 둘 다, 2026-12-15)
  const [hidden, setHidden] = useState(r?.photoPublic === false);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  // 그룹에 나 혼자(화면에선 "그룹 없음")면 카톡 카드 링크가 3일짜리 초대장 → 눌러 들어온 친구는 내 그룹으로 (사용자 결정 2026-12-17 1-A안)
  const [alone, setAlone] = useState(false);
  const gid = membership?.group.id;
  useEffect(() => {
    if (!gid) return;
    let live = true;
    loadGroupTab(gid).then((d) => live && setAlone(d.board.length <= 1)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [gid]);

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
  // 위에서부터 제목 줄·문장·카드·스위치 줄, 아래 버튼 두 줄. 카드는 남는 높이를 다 쓴다 (390×692에서 확인, 2026-12-15)
  // 가끔 붙는 줄(오늘 두 번째 사진 문장·2+1·날짜 미확인)도 높이에서 빼야 스위치가 아래 버튼에 가리지 않는다 (2026-12-15 아이폰 제보)
  const extra = (guest ? GUEST_BLOCK : 0) + (saved ? EXTRA_LINE : 0) + (alone && !guest ? EXTRA_LINE : 0) + (r && !r.counted ? EXTRA_LINE : 0) + (r?.bonus ? EXTRA_LINE : 0) + (r && !r.date_verified ? EXTRA_LINE * 2 : 0);
  const cardH = Math.max(240, Math.min(colW * 16 / 9, (win.height || 844) - CHROME - extra));
  const cardW = Math.round(cardH * 9 / 16);

  if (!r) return <Redirect href="/home" />;

  const annual = r.weekly_goal == null;
  const title = r.counted ? T.title : T.titleAgain;

  const toKakao = async () => {
    if (!input) return;
    setBusy('kakao');
    setNotice(null);
    try {
      const [square, token] = await Promise.all([
        makeDidSquareCard(input),
        alone && gid ? createInvite(gid).catch(() => null) : Promise.resolve(null),
      ]);
      await shareCardToKakao({
        image: square,
        title: T.shareTitle(input.nickname),
        description: `${input.groupName} · ${annual ? T.year : T.week} ${input.weekCount}/${input.weeklyGoal}`,
        // 혼자면 3일짜리 초대장(새 친구가 바로 들어온다). 아니면 그룹 고정 주소: 같은 그룹이면 바로 홈, 아니면 내 자리 고르기
        link: token ? inviteUrl(token) : `${siteUrl()}/join/${membership?.group.invite_code ?? ''}`,
        buttonTitle: T.shareButton,
      });
      if (token && gid) setPref(`invited:${gid}`, '1'); // 그룹 탭이 "친구 기다리는 중"으로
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

  const saveName = async () => {
    if (!name || !uid || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      await saveMyName(uid, name, { agree: !profile?.terms_agreed_at, group: membership?.group, guestGroup: CREATE.guestGroup, autoName: CREATE.autoName(name.given) });
      track('signup_complete', { toss: false });
      funnelStep('signup');
      await sess.refresh();
      setSaved(name.given);
    } catch (e) {
      setNotice({ text: e instanceof Error && e.message === 'SAVE_FAILED' ? SIGNUP.failed : errorMessage(e), tone: 'error' });
    }
    setSaving(false);
  };

  // 우상단 공유: 카드 그림 파일을 휴대폰 공유 창에 넘긴다 → 인스타·스레드 등은 사람이 고른다 (2026-12-15)
  // 공유 창이 없는 곳(카톡 안·컴퓨터)은 카드를 띄워 저장 안내. 토스판은 안 되면 휴대폰에 저장
  const toShare = async () => {
    if (!story || busy) return;
    setBusy('share');
    setNotice(null);
    const res = await shareImage(story.blob, 'haenya-story.jpg');
    if (res === 'manual') setSheet({ uri: story.url });
    setBusy(null);
  };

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

  return (
    <Screen
      footer={
        guest ? (
          <>
            <View style={styles.ask}>
              <Text style={[font.bodyBold, styles.askTitle]}>{SIGNUP.doneAsk(myRank)}</Text>
              <Text style={type.caption}>{SIGNUP.doneSub}</Text>
            </View>
            <NameField onChange={setName} onSubmit={saveName} />
            {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
            <Button label={SIGNUP.save} onPress={saveName} busy={saving} disabled={!name || saving} />
            <Button variant="text" label={SIGNUP.later} onPress={() => router.replace('/home')} disabled={saving} />
          </>
        ) : (
        <>
          {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
          <Button label={T.toKakao} onPress={toKakao} busy={busy === 'kakao'} disabled={!input || !!busy} />
          {alone ? <Text style={[type.caption, styles.center]}>{T.inviteNote}</Text> : null}
        </>
        )
      }
    >
      <View style={styles.headRow}>
        <Text style={[type.rankName, styles.title]}>{title}</Text>
        <View style={styles.headIcons}>
          <Pressable accessibilityRole="button" accessibilityLabel={T.share} hitSlop={8} onPress={toShare} disabled={!story || !!busy} style={[styles.x, (!story || !!busy) && styles.dim]}>
            <SvgXml xml={shareSvg(color.black)} width={24} height={24} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={T.later} hitSlop={8} onPress={() => router.replace('/home')} style={styles.x}>
            <Text style={styles.xText}>✕</Text>
          </Pressable>
        </View>
      </View>
      {/* 남은 횟수 문장은 뺐다(카드에 2/3가 있음, 2026-12-15). 오늘 두 번째 사진일 때만 한 줄 */}
      {!r.counted ? <Text style={[type.sentence, styles.sentence]}>{T.already}</Text> : null}
      {saved ? <Text style={[type.sentence, styles.sentence]}>{SIGNUP.doneSaved(saved, myRank)}</Text> : null}
      <View style={[styles.cardBox, { width: cardW, height: cardH }]}>
        {Platform.OS === 'web' && !web ? null : (
          <Image source={{ uri: story?.url ?? r.previewUrl }} style={styles.card} resizeMode="cover" />
        )}
      </View>
      {/* 찍을 때 '사진 숨김'을 깜빡했으면 여기서 (켜면 카드·그룹 둘 다 캐릭터만) */}
      {profile?.photos_private ? (
        // 설정에서 '내 사진 나만 보기'를 켰으면 끌 수 없어서 스위치 대신 한 줄 (같은 높이)
        <View style={styles.swRow}>
          <Text style={styles.swText}>{T.hideLocked}</Text>
        </View>
      ) : (
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: hidden }}
        accessibilityLabel={T.hideToggle}
        onPress={toggleHidden}
        style={styles.swRow}
      >
        <Text style={styles.swText}>{T.hideToggle}</Text>
        <View style={[styles.sw, hidden && styles.swOn]}>
          <View style={[styles.knob, hidden && styles.knobOn]} />
        </View>
      </Pressable>
      )}
      {r.bonus ? (
        // 연말 2+1 이벤트: 연속 짝수째 날 (DB가 판정)
        <View style={styles.bonus}>
          <BonusStar size={16} label="2+1" />
          <Text style={[type.sentence, { color: color.black, flex: 1 }]}>{T.bonus}</Text>
        </View>
      ) : null}
      {!r.date_verified ? <Text style={[type.caption, styles.note]}>{T.unverifiedNote}</Text> : null}

      <SaveImageSheet uri={sheet?.uri ?? null} text={sheet?.text} onClose={() => setSheet(null)} />
    </Screen>
  );
}

/** 카드 말고 화면에 있는 것들의 높이 합(제목 줄 48·스위치 줄 44·아래 버튼 한 줄 84, 사이 간격) */
const CHROME = 216; // 여유 24 포함 (아이폰 Safari 아래 여백)
/** 손님 이름 칸 묶음 높이(두 줄 안내 52 + 이름 칸·미리보기 100 + 나중에 44 − 카톡 버튼 줄과 겹치는 몫) */
const GUEST_BLOCK = 196;
/** 문장 한 줄 높이(간격 포함) */
const EXTRA_LINE = 32;

/** 공유 아이콘: 상자 위로 나가는 화살표 (휴대폰 공유 모양) */
const shareSvg = (stroke: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7.5 7.5L12 3l4.5 4.5"/><path d="M8 10.5H6.5a1.5 1.5 0 0 0-1.5 1.5v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>`;

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space(1), paddingBottom: space(2) },
  x: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  xText: { ...font.bodyBold, fontSize: 20, color: color.black },
  title: { fontSize: 36, lineHeight: 42, color: color.black },
  sentence: { color: color.black, paddingBottom: space(2) },
  cardBox: { alignSelf: 'center', backgroundColor: color.black, borderRadius: radius.card, overflow: 'hidden' },
  card: { width: '100%', height: '100%' },
  swRow: { alignSelf: 'center', minHeight: layout.minTouch, flexDirection: 'row', alignItems: 'center', gap: space(2) },
  swText: { ...font.body, fontSize: 13, color: color.black },
  note: { paddingTop: space(1) },
  center: { textAlign: 'center' },
  ask: { gap: space(1) },
  askTitle: { fontSize: 17, color: color.black },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingTop: space(1) },
  headIcons: { flexDirection: 'row', alignItems: 'center' },
  dim: { opacity: 0.35 },
  sw: { width: 50, height: 30, borderRadius: 15, backgroundColor: color.line, padding: 3 },
  swOn: { backgroundColor: color.black },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: color.paper },
  knobOn: { marginLeft: 20, backgroundColor: color.cream },
});
