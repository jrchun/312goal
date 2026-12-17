import Constants from 'expo-constants';
import { Redirect, router } from 'expo-router';
import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Field, Notice, PinField } from '../components/Form';
import { Toggle } from '../components/Toggle';
import { IS_TOSS } from '../lib/target';
import { Screen } from '../components/Screen';
import { deleteMyAccount, leaveGroup } from '../lib/account';
import { errorMessage } from '../lib/errors';
import { copyOrShareInvite } from '../lib/invite';
import { displayName, isGuest, isTossAccount, needsPin, nextRoute, profileComplete, useSession } from '../lib/session';
import { useScreenFocused } from '../lib/useScreenFocused';
import { supabase } from '../lib/supabase';
import type { RestoreCandidate } from '../lib/types';
import { color, font, layout, radius, space, type } from '../theme';
import { T } from '../copy/settings';
import { askPush, PUSH_ASK, stopPush } from '../lib/push';
import { GroupTab, groupKey, loadGroupTab } from '../lib/tabData';
import { useCache } from '../lib/cache';

type Msg = { text: string; tone: 'info' | 'error' } | null;

/** 문의처 (개인정보처리방침의 책임자 연락처와 같다, 사용자 확정) */
const CONTACT = 'jrchun1@naver.com';

/**
 * 설정 — 한 줄짜리 목록을 둥근 칸으로 묶는다 (2026-12-15 사용자 요청으로 정리).
 * 내 정보(이름·캐릭터·숫자) / 사진(내 사진 나만 보기, 토스는 리그·알림도) / 그룹(초대·이름·숫자 초기화·목표) / 계정 / 맨 아래 약관·문의·버전.
 * 바꾸는 칸은 줄을 눌렀을 때만 그 자리에서 열린다.
 */
export default function Settings() {
  const s = useSession();
  const focused = useScreenFocused();
  const m = s.membership;
  const g = m?.group;
  // 그룹에 나 혼자면 화면에선 "그룹 없음" (2026-12-15) → 그룹 칸·그룹 나가기를 숨긴다 (그룹 탭에서 만들고 부른다)
  const groupTab = useCache<GroupTab>(g ? groupKey(g.id) : null);
  const solo = !!groupTab && groupTab.board.length <= 1;
  useEffect(() => {
    if (g) loadGroupTab(g.id).catch(() => undefined);
  }, [g]);
  const uid = s.session?.user.id;
  const isOwner = !!g && g.owner_id === uid;

  const [family, setFamily] = useState(s.profile?.family_name ?? '');
  const [given, setGiven] = useState(s.profile?.given_name ?? '');
  const [newPin, setNewPin] = useState('');
  const [members, setMembers] = useState<RestoreCandidate[]>([]);
  const [gName, setGName] = useState(g?.name ?? '');
  const [msg, setMsg] = useState<Record<string, Msg>>({});
  const [confirm, setConfirm] = useState<'leave' | 'delete' | null>(null);
  // 줄을 누르면 그 자리에서 열리는 칸 (2026-12-15 설정 정리: 한 줄 목록 + 누르면 펼침)
  const [open, setOpen] = useState<'name' | 'pin' | 'group' | 'reset' | null>(null);
  const toggleOpen = (k: NonNullable<typeof open>) => setOpen((o) => (o === k ? null : k));
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (s.profile) {
      setFamily(s.profile.family_name ?? '');
      setGiven(s.profile.given_name ?? '');
    }
    if (g) setGName(g.name);
  }, [s.profile, g]);

  useEffect(() => {
    if (!isOwner || !g) return;
    supabase.rpc('restore_candidates', { p_code: g.invite_code }).then(({ data }) =>
      setMembers(((data as RestoreCandidate[]) ?? []).filter((x) => x.user_id !== uid)),
    );
  }, [isOwner, g, uid]);

  // 토스판: 찌르기 알림 켜짐 여부 (템플릿 검수 통과 전에는 칸 자체가 없다)
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!PUSH_ASK || !uid) return;
    supabase.rpc('toss_push_on').then(({ data }) => setPushOn(data === true));
  }, [uid]);
  const togglePush = async () => {
    setBusy('push');
    try {
      if (pushOn) {
        await stopPush();
        setPushOn(false);
        say('push', T.changed);
      } else if (await askPush()) {
        setPushOn(true);
        say('push', T.changed);
      } else say('push', T.pushFailed, 'error');
    } catch {
      say('push', T.pushFailed, 'error');
    }
    setBusy(null);
  };

  const say = (key: string, text: string, tone: 'info' | 'error' = 'info') => setMsg((x) => ({ ...x, [key]: { text, tone } }));

  const run = async (key: string, fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    setBusy(key);
    const { error } = await fn();
    setBusy(null);
    if (error) return say(key, errorMessage(error), 'error');
    await s.refresh();
    say(key, ok);
  };

  // 저장 버튼은 바꾼 칸 아래에만 나타난다 (사용자 확정 2026-11-10)
  const nameChanged = family.trim() !== (s.profile?.family_name ?? '') || given.trim() !== (s.profile?.given_name ?? '');

  if (focused && !s.loading && (!s.session || !profileComplete(s))) return <Redirect href={nextRoute(s) as never} />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/my'));
  const tossAcct = isTossAccount(s);
  const guest = isGuest(s);
  const noPin = !tossAcct && needsPin(s);
  const photosPrivate = !!s.profile?.photos_private;

  return (
    <Screen>
      {/* 토스판은 위쪽 토스 바의 뒤로 버튼이 있어 자체 뒤로 버튼을 같이 두지 않는다(앱인토스 출시 체크리스트) */}
      {IS_TOSS ? null : (
        <View style={styles.top}>
          <Button variant="text" label={T.back} onPress={back} />
        </View>
      )}
      <Text style={[styles.title, IS_TOSS && styles.titleToss]}>{T.title}</Text>

      <Head>{T.groupMe}</Head>
      <Box>
        {/* 이름 전 손님(2026-12-17): 이름 칸은 시작하기 화면(이름·약관·비밀번호)으로 */}
        <Row label={T.name} value={guest ? T.nameNone : displayName(s.profile)} onPress={() => (guest ? router.push('/login') : toggleOpen('name'))} open={open === 'name'} />
        {open === 'name' ? (
          <Panel>
            <View style={styles.nameRow}>
              <View style={styles.family}>
                <Field label={T.family} value={family} onChangeText={setFamily} maxLength={5} />
              </View>
              <View style={styles.given}>
                <Field label={T.given} value={given} onChangeText={setGiven} maxLength={10} />
              </View>
            </View>
            {/* 저장 버튼은 바꾼 칸 아래에만 나타난다 (사용자 확정 2026-11-10) */}
            {nameChanged ? (
              <Button
                label={T.saveName}
                busy={busy === 'nick'}
                disabled={!family.trim() || !given.trim()}
                onPress={() =>
                  run(
                    'nick',
                    () =>
                      supabase
                        .from('profiles')
                        .update({ family_name: family.trim(), given_name: given.trim(), nickname: `${family.trim()}${given.trim()}` })
                        .eq('id', uid!),
                    T.changed,
                  )
                }
              />
            ) : null}
          </Panel>
        ) : null}
        <Row label={T.mochi} onPress={() => router.push('/mochi')} line />
        {/* 토스 계정은 숫자 4자리가 없다(토스가 알아본다) */}
        {tossAcct || guest ? null : (
          <>
            <Row label={noPin ? T.pinSetRow : T.pinRow} onPress={() => toggleOpen('pin')} open={open === 'pin'} line />
            {open === 'pin' ? (
              <Panel>
                <PinField label={noPin ? T.pinSet : T.pin} value={newPin} onChange={setNewPin} />
                {newPin.length === 4 ? (
                  <Button
                    label={T.savePin}
                    busy={busy === 'pin'}
                    onPress={async () => {
                      await run('pin', () => supabase.rpc('set_my_pin', { p_pin: newPin }), T.pinChanged);
                      setNewPin('');
                    }}
                  />
                ) : null}
              </Panel>
            ) : null}
          </>
        )}
      </Box>
      <Note msg={msg.nick} />
      <Note msg={msg.pin} />

      <Head>{T.groupPhotos}</Head>
      <Box>
        {/* 내 사진 나만 보기 (2026-12-15): 켜면 지금까지·앞으로 올린 사진이 그룹엔 캐릭터로만 보인다 */}
        <SwitchRow
          label={T.photosPrivate}
          note={T.photosPrivateNote}
          on={photosPrivate}
          onToggle={() =>
            uid && busy !== 'photos' &&
            run('photos', () => supabase.from('profiles').update({ photos_private: !photosPrivate }).eq('id', uid), T.changed).then(() => {
              if (g) loadGroupTab(g.id).catch(() => undefined);
            })
          }
        />
        {s.profile && uid ? (
          // 공개 순위(리그·전체)에 이름·이번 주 횟수가 보인다 → 빠질 수 있게 (2026-12-04, 2026-12-15부터 웹도)
          <SwitchRow
            label={T.leagueOn}
            note={T.leagueNote}
            on={!s.profile.league_off}
            line
            onToggle={() =>
              run('league', () => supabase.from('profiles').update({ league_off: !s.profile?.league_off }).eq('id', uid), T.changed)
            }
          />
        ) : null}
        {PUSH_ASK && s.profile && uid && pushOn !== null ? (
          <SwitchRow label={T.pushOn} note={T.pushNote} on={pushOn} line onToggle={() => busy !== 'push' && togglePush()} />
        ) : null}
      </Box>
      <Note msg={msg.photos} />
      <Note msg={msg.league} />
      <Note msg={msg.push} />

      {m && g && !solo ? (
        <>
          <Head>{T.groupWith(g.name)}</Head>
          <Box>
            <Row
              label={T.copyInvite}
              onPress={async () => {
                const r = await copyOrShareInvite(g.id);
                if (r === 'copied') say('invite', T.copied);
              }}
            />
            {isOwner ? (
              <>
                <Row label={T.groupName} value={g.name} onPress={() => toggleOpen('group')} open={open === 'group'} line />
                {open === 'group' ? (
                  <Panel>
                    <Field label={T.groupName} value={gName} onChangeText={setGName} maxLength={20} />
                    {gName.trim() !== g.name ? (
                      <Button
                        label={T.saveGroup}
                        busy={busy === 'group'}
                        disabled={!gName.trim()}
                        onPress={() => run('group', () => supabase.from('groups').update({ name: gName.trim() }).eq('id', g.id), T.changed)}
                      />
                    ) : null}
                  </Panel>
                ) : null}
              </>
            ) : null}
            {isOwner && members.length ? (
              <>
                <Row label={T.resetRow} onPress={() => toggleOpen('reset')} open={open === 'reset'} line />
                {open === 'reset' ? (
                  <Panel>
                    <Text style={type.caption}>{T.resetNote}</Text>
                    {members.map((mm) => (
                      <View key={mm.user_id} style={styles.memberRow}>
                        <Text style={[type.sentence, { color: color.black }]}>{mm.display_name}</Text>
                        {mm.can_pin ? (
                          <Button
                            variant="text"
                            label={T.reset}
                            onPress={async () => {
                              const { data, error } = await supabase.rpc('reset_member_pin', { p_group_id: g.id, p_user: mm.user_id });
                              if (error) return say('reset', errorMessage(error), 'error');
                              say('reset', T.resetDone(mm.given_name ?? mm.display_name, data as string));
                            }}
                          />
                        ) : (
                          <Text style={type.caption}>{mm.claimable ? T.notYet : mm.toss ? T.tossAccount : T.kakaoAccount}</Text>
                        )}
                      </View>
                    ))}
                  </Panel>
                ) : null}
              </>
            ) : null}
            {/* 목표는 모두 주 3회 · 올해 150(남은 날만큼)으로 고정 — 사용자 결정 2026-12-04 */}
            <Row label={T.goal} value={T.goalValue(g.weekly_goal, m.season_goal)} line />
          </Box>
          <Note msg={msg.invite} />
          <Note msg={msg.group} />
          <Note msg={msg.reset} />
        </>
      ) : null}

      <Head>{T.groupAccount}</Head>
      <Box>
        {/* 토스 계정은 로그아웃이 없다(토스 앱에서 열면 다시 자동으로 들어온다) */}
        {/* 비밀번호가 없으면 로그아웃하면 다시 못 들어온다 → 정한 뒤에만 (2026-12-17) */}
        {tossAcct || noPin ? null : (
          <Row
            label={T.logout}
            arrow={false}
            onPress={async () => {
              await s.signOut();
              router.replace('/');
            }}
          />
        )}
        {g && !solo ? <Row label={T.leave} arrow={false} line={!tossAcct} onPress={() => setConfirm(confirm === 'leave' ? null : 'leave')} /> : null}
        {g && confirm === 'leave' ? (
          <Panel>
            <Text style={[type.sentence, styles.warn]}>{T.leaveWarn(isOwner)}</Text>
            <View style={styles.confirmRow}>
              <Button
                variant="poke"
                label={T.leaveConfirm}
                busy={busy === 'leave'}
                onPress={async () => {
                  setBusy('leave');
                  try {
                    await leaveGroup(g.id, uid!);
                    await s.refresh();
                    router.replace('/create-group');
                  } catch (e) {
                    say('danger', errorMessage(e), 'error');
                  }
                  setBusy(null);
                }}
              />
              <Button variant="text" label={T.cancel} onPress={() => setConfirm(null)} />
            </View>
          </Panel>
        ) : null}
        <Row label={T.deleteAccount} arrow={false} danger line={!tossAcct || !!g} onPress={() => setConfirm(confirm === 'delete' ? null : 'delete')} />
        {confirm === 'delete' ? (
          <Panel>
            <Text style={[type.sentence, styles.warn]}>{T.deleteWarn}</Text>
            <View style={styles.confirmRow}>
              <Button
                variant="poke"
                label={T.deleteConfirm}
                busy={busy === 'delete'}
                onPress={async () => {
                  setBusy('delete');
                  try {
                    await deleteMyAccount(g?.id ?? null, uid!);
                    await s.refresh();
                    router.replace('/');
                  } catch (e) {
                    say('danger', errorMessage(e), 'error');
                  }
                  setBusy(null);
                }}
              />
              <Button variant="text" label={T.cancel} onPress={() => setConfirm(null)} />
            </View>
          </Panel>
        ) : null}
      </Box>
      <Note msg={msg.danger} />

      {/* 약관·방침·문의·버전: 맨 아래 작은 글씨 (가입 뒤에도 다시 볼 수 있게) */}
      <View style={styles.foot}>
        <View style={styles.footLinks}>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/terms')}>
            <Text style={[type.caption, styles.footLink]}>{T.terms}</Text>
          </Pressable>
          <Text style={type.caption}>·</Text>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/privacy')}>
            <Text style={[type.caption, styles.footLink]}>{T.privacy}</Text>
          </Pressable>
        </View>
        <Text style={[type.caption, styles.center]}>
          {T.contact(CONTACT)} · {T.version(Constants.expoConfig?.version ?? '1.0.0')}
        </Text>
      </View>
      <View style={{ height: space(10) }} />
    </Screen>
  );
}

/** 묶음 이름 (작은 회색 글자) */
function Head({ children }: { children: ReactNode }) {
  return <Text style={styles.head}>{children}</Text>;
}

/** 둥근 연회색 칸 하나 = 묶음 하나 */
function Box({ children }: { children: ReactNode }) {
  return <View style={styles.box}>{children}</View>;
}

/** 줄 아래에 열리는 바꾸기 칸 */
function Panel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

/** 결과·오류 한 줄 (칸 바로 아래) */
function Note({ msg }: { msg: Msg | undefined }) {
  if (!msg) return null;
  return (
    <View style={styles.note}>
      <Notice tone={msg.tone}>{msg.text}</Notice>
    </View>
  );
}

/** 한 줄: 왼쪽 이름, 오른쪽 값 + › (누를 수 있으면) */
function Row({ label, value, onPress, line, open, arrow = true, danger }: {
  label: string; value?: string; onPress?: () => void; line?: boolean; open?: boolean; arrow?: boolean; danger?: boolean;
}) {
  const inner = (
    <>
      <Text style={[styles.rowLabel, danger && { color: color.textRed }]} numberOfLines={1}>{label}</Text>
      {value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
      {onPress && arrow ? <Text style={[styles.arrow, open && styles.arrowOpen]}>›</Text> : null}
    </>
  );
  if (!onPress) return <View style={[styles.row, line && styles.rowLine]}>{inner}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={open == null ? undefined : { expanded: open }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, line && styles.rowLine, pressed && styles.pressed]}
    >
      {inner}
    </Pressable>
  );
}

/** 스위치 줄. 설명(note)은 어느 스위치 얘기인지 헷갈리지 않게 이름 바로 아래에 */
function SwitchRow({ label, note, on, onToggle, line }: { label: string; note: string; on: boolean; onToggle: () => void; line?: boolean }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${label}. ${note}`}
      onPress={onToggle}
      style={[styles.row, line && styles.rowLine]}
    >
      <View style={styles.switchText}>
        <Text style={styles.switchLabel}>{label}</Text>
        <Text style={type.caption}>{note}</Text>
      </View>
      <Toggle on={on} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', paddingTop: space(2) },
  titleToss: { paddingTop: space(6) },
  title: { ...font.display, fontSize: 34, lineHeight: 40, color: color.black, paddingTop: space(1) },
  head: { ...font.bodySemi, fontSize: 13, color: color.bodyGray, paddingTop: space(5), paddingBottom: space(2), paddingHorizontal: space(1) },
  box: { backgroundColor: color.surface, borderRadius: radius.button, overflow: 'hidden' },
  row: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: space(2), paddingHorizontal: space(4), paddingVertical: space(2) },
  rowLine: { borderTopWidth: 1, borderTopColor: color.line },
  pressed: { opacity: 0.6 },
  rowLabel: { ...font.bodySemi, fontSize: 16, color: color.black, flex: 1 },
  switchText: { flex: 1, gap: 2, paddingVertical: space(1) },
  switchLabel: { ...font.bodySemi, fontSize: 16, color: color.black },
  rowValue: { ...font.body, fontSize: 15, color: color.bodyGray, flexShrink: 1, maxWidth: '55%' },
  arrow: { ...font.body, fontSize: 18, color: color.gray, marginTop: -2 },
  arrowOpen: { transform: [{ rotate: '90deg' }] },
  panel: { gap: space(3), paddingHorizontal: space(4), paddingBottom: space(4), paddingTop: space(1) },
  note: { paddingTop: space(2), paddingHorizontal: space(1) },
  warn: { color: color.textRed },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: space(4), minHeight: layout.minTouch },
  nameRow: { flexDirection: 'row', gap: space(4) },
  family: { width: 96 },
  given: { flex: 1 },
  memberRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  foot: { alignItems: 'center', gap: space(1), paddingTop: space(6) },
  footLinks: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  footLink: { minHeight: 32, textAlignVertical: 'center', lineHeight: 32 },
  center: { textAlign: 'center' },
});
