/** 앱(native)은 영상 굽기 2단계 — 자리만 */
export const BAKE_W = 720;
export const BAKE_H = 1280;
export type BakeCaps = { videoEncoder: boolean; codec: string | null; mediaRecorder: string[]; ua: string };
export async function bakeCaps(): Promise<BakeCaps> {
  return { videoEncoder: false, codec: null, mediaRecorder: [], ua: 'native' };
}
export async function bakeVideo(_o: {
  codec: string;
  scenes: number;
  seconds: (i: number) => number;
  draw: (ctx: CanvasRenderingContext2D, i: number) => Promise<void> | void;
  onProgress?: (done: number, total: number) => void;
}): Promise<Blob> {
  throw new Error('NOT_SUPPORTED');
}
