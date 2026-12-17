import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Label, Notice } from '../../components/Form';
import { MemberCircles } from '../../components/MemberCircles';
import { Rule } from '../../components/Rule';
import { Screen } from '../../components/Screen';
import { Wordmark } from '../../components/Wordmark';
import { errorMessage } from '../../lib/errors';
import { isNamed, useSession } from '../../lib/session';
import { track } from '../../lib/track';
import { supabase } from '../../lib/supabase';
import { IS_TOSS } from '../../lib/target';
import type { InvitePreview, RestoreCandidate } from '../../lib/types';
import { color, radius, space, type } from '../../theme';
import { T } from '../../copy/join';
import { fitHeadline, fitName, useHeadlineWidth } from '../../lib/fit';

/**
 * 초대 랜딩 (/join/[code]) — "너도 했냐?" 한 문장과 참여 버튼만.
 * 로그인돼 있고 그룹이 없으면 자동으로 합류하고 /joined 로 간다.
 */
export default function Join() {
  const { code: rawCode, fresh } = useLocalSearchParams<{ code: string; fresh?: string }>();
  const code = (rawCode ?? '').toUpperCase();
  const s = useSession();
  const headW = useHeadlineWidth();
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined); // undefined = 불러오는 중
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [memberList, setMembers] = useState<RestoreCandidate[] | null>(null); // null = 불러오는 중
  const members = memberList ?? [];
  const [asNew, setAsNew] = useState(false);
  const [confirmMove, setConfirmMove] = useState(false);
  const joining = useRef(false);
  // 화면 아래에 깔려 있는(안 보이는) 초대 화면이 같이 합류 요청을 보내지 않게, 보이는 화면만 합류한다
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    if (!code || code === '[CODE]') return;
    supabase
      .rpc('get_invite_preview', { p_code: code })
      .maybeSingle()
      .then(({ data }) => setPreview((data as InvitePreview | null) ?? null));
    supabase.rpc('restore_candidates', { p_code: code }).then(({ data }) => setMembers((data as RestoreCandidate[]) ?? []));
  }, [code]);

  const loggedIn = !s.loading && !!s.session;
  // 이름 전 손님(2026-12-17)도 그룹에 들어가려면 이름부터: 친구들이 이름으로 알아본다
  const agreed = isNamed(s);
  // 주소 값은 초대장(3일) 또는 그룹 고정 코드. 둘 다 미리보기가 그룹 id를 알려 준다
  const alreadyHere = !!s.membership && (s.membership.group.invite_code === code || preview?.group_id === s.membership.group.id);
  // 새 멤버는 유효한 초대장으로만 들어온다(2026-12-04). 기한 지난 초대장·그룹 코드면 합류·옮기기 버튼 대신 안내
  const noInvite = !!preview && !alreadyHere && preview.invite_state !== 'invite';
  // 내 그룹에 나 혼자면(가입 때 저절로 생긴 그룹, 화면에선 "그룹 없음" — 2026-12-15) 옮기기를 묻지 않고 그냥 참여처럼
  const [solo, setSolo] = useState<boolean | null>(null);
  const myGid = s.membership?.group.id;
  useEffect(() => {
    if (!myGid) return;
    supabase.from('group_members').select('user_id', { count: 'exact', head: true }).eq('group_id', myGid)
      .then(({ count }) => setSolo(count != null ? count <= 1 : false));
  }, [myGid]);
  const otherGroup = !!s.membership && !alreadyHere && solo === false;
  const soloJoin = !!s.membership && !alreadyHere && solo === true;
  // 미리 만들어 둔 빈 자리(아직 아무도 안 들어온 이름)가 있으면, 로그인한 사람이라도 바로 새 멤버로 넣지 않고
  // "혹시 이 중에 너 있어?"를 먼저 묻는다 (같은 사람이 두 명이 되는 것 방지). "새로 들어간다"를 골랐으면 그대로 합류.
  // 토스판은 웹 계정(이름+숫자)으로 들어가는 길이 없다(앱인토스: 토스 외 로그인 금지) → 동그라미·빈 자리 묻기 없이 새 멤버로
  const openSeats = !IS_TOSS && members.some((m) => m.claimable);
  const askSeat = loggedIn && agreed && !s.membership && openSeats && fresh !== '1' && !asNew;
  const canAutoJoin = focused && loggedIn && agreed && !s.membership && !!preview && !preview.is_full && !noInvite && memberList !== null && !askSeat;

  useEffect(() => {
    if (!canAutoJoin || joining.current) return;
    joining.current = true;
    (async () => {
      setBusy(true);
      const { error: e } = await supabase.rpc('join_group', { p_code: code });
      if (e) {
        setBusy(false);
        setError(errorMessage(e));
        return;
      }
      track('group_join', { moved: false });
      await s.refresh();
      router.replace('/joined');
    })();
  }, [canAutoJoin, code, s]);

  // 카톡에서 찌르기·인증 카드를 눌러 왔는데 이미 이 그룹이면 바로 홈으로
  if (focused && loggedIn && agreed && alreadyHere) return <Redirect href="/home" />;
  if (focused && loggedIn && !agreed) return <Redirect href={`/login?next=${encodeURIComponent(`/join/${code}`)}` as never} />;

  // 그룹 옮기기: 지금 그룹에서 나가고 이 그룹으로. 내 인증 기록은 DB move_group이 같이 옮긴다
  const move = async () => {
    setBusy(true);
    setError('');
    const { error: e } = await supabase.rpc('move_group', { p_code: code });
    if (e) {
      setBusy(false);
      setError(errorMessage(e));
      return;
    }
    track('group_join', { moved: true });
    await s.refresh();
    router.replace('/joined');
  };
  const curGroup = s.membership?.group.name ?? '';

  // 로그인 전: 가입하고 돌아오면 바로 새 멤버로 합류(fresh=1). 빈 자리를 물어보는 중이면: 새로 들어간다
  const join = () => (askSeat ? setAsNew(true) : router.push(`/login?next=${encodeURIComponent(`/join/${code}?fresh=1`)}` as never));

  const invalid = preview === null;
  const inviter = preview?.owner_nickname;
  const pct = preview && preview.week_target ? Math.min(1, preview.week_total / preview.week_target) : 0;

  // 주 버튼은 화면 아래에 붙인다: 멤버가 많아도 카톡으로 받은 사람이 바로 [참여하기]를 본다 (2026-12-03)
  const footer = (
    <>
      <Notice tone="error">
        {error ||
          (preview?.is_full && !alreadyHere ? errorMessage({ message: 'GROUP_FULL' }) : '') ||
          (noInvite ? errorMessage({ message: preview?.invite_state === 'expired' ? 'INVITE_EXPIRED' : 'INVITE_NEEDED' }) : '')}
      </Notice>
      {otherGroup && (invalid || noInvite) ? (
        <Button variant="text" label={T.backToGroup(curGroup)} onPress={() => router.replace('/home')} />
      ) : otherGroup && confirmMove ? (
        <>
          <Notice>{T.moveConfirm(curGroup)}</Notice>
          <Button label={T.moveYes} onPress={move} busy={busy} />
          <Button variant="text" label={T.moveNo} onPress={() => setConfirmMove(false)} disabled={busy} />
        </>
      ) : otherGroup ? (
        <>
          {IS_TOSS || !members.length ? <Notice>{T.moveNote(curGroup)}</Notice> : null}
          <Button label={T.move} onPress={() => setConfirmMove(true)} disabled={preview === undefined} />
          <Button variant="text" label={T.backToGroup(curGroup)} onPress={() => router.replace('/home')} />
        </>
      ) : invalid || noInvite ? (
        <Button label={T.first} onPress={() => router.replace(soloJoin ? '/home' : '/')} />
      ) : soloJoin ? (
        // 혼자인 내 그룹 → 이 그룹으로 옮긴다(내 인증 기록도 같이). 사용자에겐 그냥 "참여하기"
        <Button label={T.join} onPress={move} busy={busy} disabled={!!preview?.is_full} />
      ) : alreadyHere ? (
        <>
          <Notice>{T.already}</Notice>
          <Button label={T.home} onPress={() => router.replace('/home')} />
        </>
      ) : (
        <Button
          label={askSeat ? T.newSeat : members.length && !loggedIn && !IS_TOSS ? T.firstJoin : T.join}
          onPress={join}
          busy={busy || preview === undefined || (loggedIn && canAutoJoin) || (!!s.membership && !alreadyHere && solo === null)}
          disabled={!!preview?.is_full}
        />
      )}
      {IS_TOSS ? null : <Text style={[type.caption, styles.center]}>{T.noInstall}</Text>}
    </>
  );

  return (
    <Screen footer={footer}>
      <View style={styles.top}>
        <Wordmark size={22} tone="black" />
        {inviter ? <Text style={[type.caption, { color: color.black }]}>{T.inviter(inviter)}</Text> : null}
      </View>
      <Text style={[type.headline, styles.headline, invalid ? styles.headlineSmall : fitHeadline(T.title, undefined, headW)]} numberOfLines={2}>
        {invalid ? T.invalidTitle : T.title}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        {invalid
          ? T.invalid
          : T.intro}
      </Text>

      {preview ? (
        <View style={styles.card}>
          <View style={styles.cardRow}>
            {(() => {
              // 긴 그룹 이름(최대 20자)이 잘리지 않게 (2026-12-15): 오른쪽 목표 글자를 빼고 남는 폭
              const fit = fitName(preview.group_name, 24, headW - 120, 20);
              return <Text style={[type.rankName, styles.groupName, fit.style]} numberOfLines={fit.lines}>{preview.group_name}</Text>;
            })()}
            <Text style={[type.caption, { color: color.black, flexShrink: 0 }]}>
              {T.goal(preview.weekly_goal, preview.season_year)}
            </Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={[type.caption, { color: color.black }]}>{T.total(preview.member_count)}</Text>
            <Text style={[type.button, { color: color.black }]}>
              {T.count(preview.week_total, preview.week_target)}
            </Text>
          </View>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${pct * 100}%` }]} />
          </View>
        </View>
      ) : null}

      {!IS_TOSS && !s.loading && (!loggedIn || otherGroup || askSeat) && members.length ? (
        <View style={styles.members}>
          <Label>{otherGroup ? T.pickOther : askSeat ? T.pickSeat : T.pick}</Label>
          {otherGroup ? (
            <Text style={[type.caption, styles.switchNote]}>
              {T.switchNote(s.membership?.group.name ?? '')}
            </Text>
          ) : null}
          <MemberCircles
            members={members}
            size={68}
            onPick={async (m) => {
              // 다른 그룹 계정으로 로그인돼 있으면 이 브라우저에서만 로그아웃(다른 기기는 그대로) → 내 자리로
              // (s.signOut은 로그인 상태가 비워질 때까지 기다린다 → 되찾기 화면이 예전 계정으로 튕기지 않는다)
              if (loggedIn) await s.signOut();
              router.push(`/restore?code=${code}&user=${m.user_id}` as never);
            }}
          />
        </View>
      ) : null}

    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(4) },
  headline: { color: color.red, paddingTop: space(4), paddingBottom: space(2) },
  headlineSmall: { fontSize: 96, lineHeight: 96 * 0.9, letterSpacing: -4 },
  sentence: { color: color.black, paddingTop: space(4) },
  switchNote: { paddingBottom: space(3) },
  // 연회색 둥근 칸 (웹·토스 같은 모양)
  card: { marginTop: space(5), borderRadius: radius.card, backgroundColor: color.surface, padding: space(4), gap: space(3) },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space(3) },
  groupName: { color: color.black, fontSize: 24, lineHeight: 30, flexShrink: 1 },
  bar: { height: space(2), borderRadius: space(1), overflow: 'hidden', backgroundColor: color.line },
  barFill: { height: '100%', backgroundColor: color.red },
  members: { gap: space(4), paddingTop: space(6), paddingBottom: space(4) },
  center: { textAlign: 'center' },
});
