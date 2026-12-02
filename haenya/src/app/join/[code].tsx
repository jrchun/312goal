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
import { profileComplete, useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { IS_TOSS } from '../../lib/target';
import type { InvitePreview, RestoreCandidate } from '../../lib/types';
import { color, line, space, type } from '../../theme';

/**
 * 초대 랜딩 (/join/[code]) — "너도 했냐?" 한 문장과 참여 버튼만.
 * 로그인돼 있고 그룹이 없으면 자동으로 합류하고 /joined 로 간다.
 */
export default function Join() {
  const { code: rawCode, fresh } = useLocalSearchParams<{ code: string; fresh?: string }>();
  const code = (rawCode ?? '').toUpperCase();
  const s = useSession();
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined); // undefined = 불러오는 중
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [memberList, setMembers] = useState<RestoreCandidate[] | null>(null); // null = 불러오는 중
  const members = memberList ?? [];
  const [asNew, setAsNew] = useState(false);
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
  const agreed = profileComplete(s);
  const alreadyHere = s.membership?.group.invite_code === code;
  const otherGroup = !!s.membership && !alreadyHere;
  // 미리 만들어 둔 빈 자리(아직 아무도 안 들어온 이름)가 있으면, 로그인한 사람이라도 바로 새 멤버로 넣지 않고
  // "혹시 이 중에 너 있어?"를 먼저 묻는다 (같은 사람이 두 명이 되는 것 방지). "새로 들어간다"를 골랐으면 그대로 합류.
  // 토스판은 웹 계정(이름+숫자)으로 들어가는 길이 없다(앱인토스: 토스 외 로그인 금지) → 동그라미·빈 자리 묻기 없이 새 멤버로
  const openSeats = !IS_TOSS && members.some((m) => m.claimable);
  const askSeat = loggedIn && agreed && !s.membership && openSeats && fresh !== '1' && !asNew;
  const canAutoJoin = focused && loggedIn && agreed && !s.membership && !!preview && !preview.is_full && memberList !== null && !askSeat;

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
      await s.refresh();
      router.replace('/joined');
    })();
  }, [canAutoJoin, code, s]);

  // 카톡에서 찌르기·인증 카드를 눌러 왔는데 이미 이 그룹이면 바로 홈으로
  if (focused && loggedIn && agreed && alreadyHere) return <Redirect href="/home" />;
  if (focused && loggedIn && !agreed) return <Redirect href={`/login?next=${encodeURIComponent(`/join/${code}`)}` as never} />;

  // 로그인 전: 가입하고 돌아오면 바로 새 멤버로 합류(fresh=1). 빈 자리를 물어보는 중이면: 새로 들어간다
  const join = () => (askSeat ? setAsNew(true) : router.push(`/login?next=${encodeURIComponent(`/join/${code}?fresh=1`)}` as never));

  const invalid = preview === null;
  const inviter = preview?.owner_nickname;
  const pct = preview && preview.week_target ? Math.min(1, preview.week_total / preview.week_target) : 0;

  return (
    <Screen>
      <View style={styles.top}>
        <Wordmark size={22} tone="black" />
        {inviter ? <Text style={[type.caption, { color: color.black }]}>{inviter}의 초대</Text> : null}
      </View>
      <Text style={[type.headline, styles.headline, invalid && styles.headlineSmall]} adjustsFontSizeToFit numberOfLines={2}>
        {invalid ? '없는\n링크다.' : '너도\n했냐?'}
      </Text>
      <Rule />
      <Text style={[type.sentence, styles.sentence]}>
        {invalid
          ? '초대 링크가 틀렸거나 그룹이 없어졌다.'
          : '친구끼리 운동 인증.\n사진 한 장이면 끝.\n안 하면 단톡방에서 찔린다.'}
      </Text>

      {preview ? (
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <Text style={[type.rankName, styles.groupName]} numberOfLines={1}>{preview.group_name}</Text>
            <Text style={[type.caption, { color: color.black }]}>
              {preview.weekly_goal == null ? '연간 목표' : `주 ${preview.weekly_goal}회`} · {preview.season_year} 시즌
            </Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={[type.caption, { color: color.black }]}>이번 주 그룹 합계 · {preview.member_count}명</Text>
            <Text style={[type.button, { color: color.black }]}>
              {preview.week_target == null ? `${preview.week_total}회` : `${preview.week_total} / ${preview.week_target}회`}
            </Text>
          </View>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${pct * 100}%` }]} />
          </View>
        </View>
      ) : null}

      {!IS_TOSS && !s.loading && (!loggedIn || otherGroup || askSeat) && members.length ? (
        <View style={styles.members}>
          <Label>{otherGroup ? '이 그룹 사람이야? 너를 눌러' : askSeat ? '혹시 이 중에 너 있어? 너를 눌러' : '이미 있어? 너를 눌러'}</Label>
          {otherGroup ? (
            <Text style={[type.caption, styles.switchNote]}>
              지금은 다른 그룹({s.membership?.group.name}) 계정으로 들어와 있다. 누르면 이 폰에서는 그 계정에서 나가고 이 그룹으로 간다.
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

      <View style={styles.actions}>
        <Notice tone="error">
          {error ||
            (preview?.is_full && !alreadyHere ? errorMessage({ message: 'GROUP_FULL' }) : '') ||
            (otherGroup && (IS_TOSS || !members.length) ? errorMessage({ message: 'ALREADY_IN_GROUP' }) : '')}
        </Notice>
        {otherGroup ? (
          <Button variant="text" label={`원래 그룹(${s.membership?.group.name})으로`} onPress={() => router.replace('/home')} />
        ) : invalid ? (
          <Button label="처음으로" onPress={() => router.replace('/')} />
        ) : alreadyHere ? (
          <>
            <Notice>이미 이 그룹이다.</Notice>
            <Button label="홈으로" onPress={() => router.replace('/home')} />
          </>
        ) : (
          <Button
            label={askSeat ? '아니, 새로 들어간다' : members.length && !loggedIn && !IS_TOSS ? '처음이야. 참여하기' : '참여하기'}
            onPress={join}
            busy={busy || preview === undefined || (loggedIn && canAutoJoin)}
            disabled={!!preview?.is_full}
          />
        )}
        {IS_TOSS ? null : <Text style={[type.caption, styles.center]}>앱 설치 없이 웹에서 바로 시작</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space(4) },
  headline: { color: color.red, paddingTop: space(4), paddingBottom: space(2) },
  headlineSmall: { fontSize: 96, lineHeight: 96 * 0.9, letterSpacing: -4 },
  sentence: { color: color.black, paddingTop: space(4) },
  switchNote: { paddingBottom: space(3) },
  card: { marginTop: space(6), borderWidth: 2, borderColor: color.black, padding: space(4), gap: space(3) },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space(3) },
  groupName: { color: color.black, fontSize: 24, lineHeight: 30, flexShrink: 1 },
  bar: { height: line.section, backgroundColor: color.cream, borderWidth: 1, borderColor: color.black },
  barFill: { height: '100%', backgroundColor: color.black },
  members: { gap: space(4), paddingTop: space(8) },
  actions: { marginTop: 'auto', gap: space(2), paddingVertical: space(6) },
  center: { textAlign: 'center' },
});
