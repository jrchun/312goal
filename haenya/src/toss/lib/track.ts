/** 토스판 행동 기록: 토스 SDK Analytics.log (원래: src/lib/track.ts). 콘솔 › 핵심 지표에서 이 이름들로 지표를 만든다. */
import type { TrackName } from '../../lib/track';
import { tossLog } from '../sdk';

export type { TrackName } from '../../lib/track';

export function track(name: TrackName, params: Record<string, string | number | boolean> = {}): void {
  tossLog(name, params).catch(() => undefined);
}
