/** 그룹 소식 한 줄 문구 (웹판). 토스판은 src/toss/copy/feed.ts. 새 종류를 DB에 추가하면 두 파일 다 고친다. */
import type { FeedEvent } from '../lib/feed';
import { subj } from '../lib/korean';

const EX: Record<string, string> = { strength: '근력', run: '러닝', yoga: '요가', home: '홈트' };
const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);

/** 소식 한 줄. warn = 감시용(숫자 초기화)이라 빨간 글씨. 모르는 종류면 null */
export function feedText(e: FeedEvent): { text: string; warn?: boolean } | null {
  const d = e.data;
  const a = d.actor_name ?? '누군가';
  const t = d.target_name ?? '누군가';
  switch (e.kind) {
    case 'checkin': {
      const weekly = num(d.weekly_goal);
      const count = weekly == null ? `올해 ${num(d.season_count) ?? 0}번째.` : `이번 주 ${num(d.week_count) ?? 0}/${weekly}.`;
      const min = num(d.after_nudge_min);
      const after = min == null ? '' : ` 찔리고 ${min < 60 ? `${Math.max(1, min)}분` : `${Math.round(min / 60)}시간`} 만에.`;
      const bonus = d.bonus === true ? ' 2+1 보너스.' : '';
      const ex = EX[String(d.exercise)] ? ` ${EX[String(d.exercise)]}.` : '';
      return { text: `${a} 했다.${ex} ${count}${bonus}${d.verified === false ? ' 날짜 미확인.' : ''}${after}` };
    }
    case 'nudge': {
      const n = num(d.week_nudged) ?? 1;
      return { text: `${subj(a)} ${t} 찔렀다.${n >= 2 ? ` ${t} 이번 주 ${n}번째.` : ''}` };
    }
    case 'nudge_all':
      return { text: `${subj(a)} 다 같이 찔렀다. ${num(d.count) ?? 0}명.` };
    case 'milestone':
      return { text: `${a} ${num(d.count) ?? 0}회 찍었다.` };
    case 'goal_done':
      return { text: `${a} 올해 목표 끝. ${num(d.count) ?? 0}회.` };
    case 'overtake': {
      const passed = Array.isArray(d.passed) ? (d.passed as string[]) : [];
      return passed.length ? { text: `${subj(a)} ${passed.join('·')} 제치고 ${num(d.rank) ?? ''}등.` } : null;
    }
    case 'silence':
      return { text: `${t} ${num(d.days) ?? 0}일째 무소식.` };
    case 'pin_reset':
      return { text: `그룹장 ${subj(a)} ${t} 비밀번호를 초기화했다.`, warn: true };
    case 'goal_change':
      return { text: `${a}, 올해 목표 ${d.from} → ${d.to}.` };
    case 'checkin_delete': {
      const [, m, day] = String(d.date ?? '').split('-');
      return { text: `${subj(a)} ${Number(m)}월 ${Number(day)}일 인증을 지웠다.` };
    }
    case 'photo_remove': {
      const [, m, day] = String(d.date ?? '').split('-');
      return { text: `${subj(a)} ${Number(m)}월 ${Number(day)}일 인증 사진을 지웠다. 횟수는 그대로.` };
    }
    case 'group_rename':
      return { text: `그룹 이름 ${d.from} → ${d.to}.` };
    case 'weekly_goal':
      if (d.to == null) return { text: '주간 목표를 없앴다. 이제 올해 목표만.' };
      if (d.from == null) return { text: `주간 목표가 생겼다. 주 ${d.to}회.` };
      return { text: `주간 목표 ${d.from} → ${d.to}회.` };
    case 'join':
      return { text: `${a} 들어왔다.` };
    case 'seat':
      return { text: `${subj(a)} 자리 찾아 들어왔다.` };
    case 'leave':
      return { text: `${a} 나갔다.` };
    case 'owner_change':
      return { text: `이제 그룹장은 ${t}.` };
    case 'rename':
      return { text: `${d.from} → ${d.to}. 이름 바꿨다.` };
    default:
      return null;
  }
}
