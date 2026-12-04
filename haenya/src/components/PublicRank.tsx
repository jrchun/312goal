import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { Notice } from './Form';
import { RankRow } from './RankRow';
import { Rule } from './Rule';
import { makeBragCard } from '../lib/cards';
import { checkDate, weekShort } from '../lib/dates';
import { inviteUrl } from '../lib/invite';
import { createInvite } from '../lib/inviteToken';
import { shareCardToKakao } from '../lib/kakao';
import { supabase } from '../lib/supabase';
import { color, space, type } from '../theme';
import { T } from '../copy/group';

type Row = { rank: number; name: string; week_count: number; is_me: boolean };
type League = { league: number; rows: Row[] } | null;
type Everyone = { total: number; top: Row[]; me: Row | null } | null;

/**
 * 공개 순위 (토스판, 사용자 결정 2026-12-04): 이번 주 리그(20명) / 전체.
 * 모르는 사람들이라 이름 찌르기 대신 [내 기록으로 찌르기] = 내 기록 카드를 내 친구에게(링크는 우리 그룹 초대).
 * DB `league_board()` · `everyone_board()` — 토스 계정이 아니거나 빠지기를 골랐으면 null.
 */
export function PublicRank({ scope, group }: { scope: 'league' | 'all'; group: { id: string; name: string } }) {
  const [league, setLeague] = useState<League | undefined>(undefined);
  const [all, setAll] = useState<Everyone | undefined>(undefined);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const fn = scope === 'league' ? 'league_board' : 'everyone_board';
    supabase.rpc(fn).then(({ data, error }) => {
      if (!alive) return;
      if (error) setMsg(T.bragFailed);
      if (scope === 'league') setLeague((data as League) ?? null);
      else setAll((data as Everyone) ?? null);
    });
    return () => {
      alive = false;
    };
  }, [scope]);

  const data = scope === 'league' ? league : all;
  if (data === undefined) return <Text style={type.caption}>{T.loading}</Text>;
  if (data === null) return <Text style={[type.sentence, { color: color.black }]}>{T.publicOff}</Text>;

  const rows: Row[] = scope === 'league' ? (league as NonNullable<League>).rows : (all as NonNullable<Everyone>).top;
  const me = scope === 'league' ? rows.find((r) => r.is_me) : (all as NonNullable<Everyone>).me;
  // 한 번 더 하면 몇 위? = 나보다 횟수가 많은 사람 중, 나 +1 이하인 사람 수만큼 올라간다
  const pool = scope === 'league' ? rows : [...rows, ...(me && !rows.some((r) => r.is_me) ? [me] : [])];
  const nextPlace = me ? 1 + pool.filter((r) => !r.is_me && r.week_count > me.week_count + 1).length : 0;
  // 전체는 위 10명만 받아서 사이 사람을 모른다 → 리그에서만
  const hint = !me || scope !== 'league' ? '' : me.rank === 1 ? (me.week_count > 0 ? T.topPlace : '') : nextPlace < me.rank ? T.nextPlace(nextPlace) : '';
  const total = scope === 'league' ? rows.length : (all as NonNullable<Everyone>).total;
  const pct = me && total ? Math.max(1, Math.ceil((me.rank / total) * 100)) : 0;
  const meOutside = scope === 'all' && me && !rows.some((r) => r.is_me);
  const place = me ? (scope === 'league' ? `${T.scopeLeague} ${me.rank}위` : `${T.scopeAll} 상위 ${pct}%`) : '';

  const brag = async () => {
    if (!me) return;
    setBusy(true);
    setMsg('');
    try {
      // 링크는 3일짜리 초대장 → 받은 사람이 들어오면 우리 그룹 멤버
      const [image, token] = await Promise.all([
        makeBragCard({ name: me.name, weekLabel: weekShort(checkDate()), weekCount: me.week_count, place }),
        createInvite(group.id),
      ]);
      await shareCardToKakao({
        image,
        title: T.bragTitle(me.name, me.week_count),
        description: T.bragDescription,
        link: inviteUrl(token),
        buttonTitle: T.bragButton,
      });
      setMsg(T.bragSent);
    } catch (e) {
      if (!(e instanceof Error && e.message === 'CANCELLED')) setMsg(T.bragFailed);
    }
    setBusy(false);
  };

  return (
    <View>
      {rows.map((r) => (
        <RankRow key={`${r.rank}-${r.name}-${r.is_me}`} rank={r.rank} name={r.name} value={T.thisWeek(r.week_count)} isMe={r.is_me} compact />
      ))}
      {meOutside && me ? (
        <>
          <Text style={[type.caption, styles.gap]}>· · ·</Text>
          <RankRow rank={me.rank} name={me.name} value={T.thisWeek(me.week_count)} isMe compact />
        </>
      ) : null}
      <Rule weight="row" />
      <Text style={[type.caption, styles.note]}>
        {scope === 'league' ? T.leagueNote(rows.length) : T.allNote(total, pct)}
      </Text>
      {hint ? <Text style={[type.sentence, styles.hint]}>{hint}</Text> : null}
      <View style={styles.cta}>
        <Notice>{msg}</Notice>
        <Button variant="poke" fill label={T.brag} onPress={brag} busy={busy} disabled={!me} />
        <Text style={type.caption}>{T.bragNote}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { textAlign: 'center', paddingVertical: space(1) },
  note: { paddingTop: space(2) },
  hint: { color: color.black, paddingTop: space(2) },
  cta: { gap: space(2), paddingTop: space(4) },
});
