/** 찌르기 알림을 누르면 열리는 화면(/poked) 문구 (웹판). 토스판은 src/toss/copy/poked.ts */
import { subj } from '../lib/korean';

export const T = {
  head: (name: string) => `${subj(name)} 찔렀다.`,
  headNone: '찌른 사람 없다.',
  noneLine: '최근 일주일 동안 아무도 안 찔렀다.',
  askedToday: '오늘 운동하고 물어봤다.',
  askedOn: (label: string) => `${label}에 찔렀다.`,
  today: '오늘',
  noPhoto: '보여 줄 사진이 없다.',
  week: '이번 주',
  year: '올해',
  me: '나',
  checkin: '나도 인증하기',
  home: '홈으로',
  failed: '못 불러왔다. 잠시 뒤에 다시.',
};
