/**
 * 영상 바로 굽기 (WebCodecs + mp4-muxer) — 시험 단계 (2026-12-04).
 * 지금 내 영상(clip.web.ts)은 재생하면서 녹화해서 영상 길이만큼 기다리고, 느린 폰은 버벅임까지 녹화된다.
 * 여기서는 사진을 한 장씩 바로 영상 파일(mp4, H.264)로 굽는다 → 기다림 없음, 화질 일정.
 * 토스 앱·아이폰·안드로이드에서 되는지 /debug/video 로 먼저 확인한다.
 */
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export const BAKE_W = 720;
export const BAKE_H = 1280;
const FPS = 30;
/** 앞에서부터 시도할 H.264 설정 (기본 → 메인 → 하이) */
const CODECS = ['avc1.42001f', 'avc1.4d0028', 'avc1.640028'];

export type BakeCaps = {
  videoEncoder: boolean;
  codec: string | null;
  mediaRecorder: string[];
  ua: string;
};

export async function bakeCaps(): Promise<BakeCaps> {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '?';
  const mediaRecorder =
    typeof MediaRecorder === 'undefined'
      ? []
      : ['video/mp4', 'video/webm'].filter((t) => MediaRecorder.isTypeSupported?.(t));
  if (typeof VideoEncoder === 'undefined') return { videoEncoder: false, codec: null, mediaRecorder, ua };
  for (const codec of CODECS) {
    try {
      const r = await VideoEncoder.isConfigSupported({ codec, width: BAKE_W, height: BAKE_H, bitrate: 4_000_000, framerate: FPS });
      if (r.supported) return { videoEncoder: true, codec, mediaRecorder, ua };
    } catch {
      // 다음 설정으로
    }
  }
  return { videoEncoder: true, codec: null, mediaRecorder, ua };
}

/**
 * 장면 목록을 영상으로. draw(ctx, i)가 i번째 장면을 그리고, 장면마다 seconds초 동안 보인다.
 * 같은 장면은 처음 한 프레임만 키프레임, 나머지는 같은 그림이라 아주 작고 빠르다.
 */
export async function bakeVideo(o: {
  codec: string;
  scenes: number;
  seconds: (i: number) => number;
  draw: (ctx: CanvasRenderingContext2D, i: number) => Promise<void> | void;
  onProgress?: (done: number, total: number) => void;
}): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = BAKE_W;
  canvas.height = BAKE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('NO_CANVAS');

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width: BAKE_W, height: BAKE_H }, fastStart: 'in-memory' });
  let failed: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      failed = e instanceof Error ? e : new Error(String(e));
    },
  });
  encoder.configure({ codec: o.codec, width: BAKE_W, height: BAKE_H, bitrate: 4_000_000, framerate: FPS });

  const frameUs = 1_000_000 / FPS;
  let t = 0;
  let n = 0;
  for (let i = 0; i < o.scenes; i++) {
    await o.draw(ctx, i);
    const frames = Math.max(1, Math.round(o.seconds(i) * FPS));
    for (let f = 0; f < frames; f++) {
      if (failed) throw failed;
      const frame = new VideoFrame(canvas, { timestamp: Math.round(t), duration: Math.round(frameUs) });
      encoder.encode(frame, { keyFrame: f === 0 || n % (FPS * 2) === 0 });
      frame.close();
      t += frameUs;
      n += 1;
      // 인코더가 밀리면 잠깐 기다린다 (메모리)
      if (encoder.encodeQueueSize > 30) await new Promise((r) => setTimeout(r, 0));
    }
    o.onProgress?.(i + 1, o.scenes);
  }
  await encoder.flush();
  encoder.close();
  if (failed) throw failed;
  muxer.finalize();
  return new Blob([target.buffer], { type: 'video/mp4' });
}
