/**
 * Cloudflare Worker 진입점 (2026-12 Pages → Workers로 옮김). 주소: https://haenya.woongstudio.com
 *
 * - 화면·그림 같은 정적 파일은 wrangler.jsonc의 assets(dist/)가 바로 내준다. 이 코드는 아래 두 경우만 받는다
 *   (run_worker_first).
 *   1) /api/* → functions/api/*.ts 를 그대로 부른다(Pages 때 쓰던 코드를 같이 쓴다).
 *   2) /join/* → /join/[code] 화면을 내준다(Pages의 _redirects "200" 다시 쓰기와 같은 일).
 * - 옛 주소 haenya.pages.dev(Pages)는 같은 functions/를 계속 쓰고, CANONICAL_ORIGIN을 넣으면 새 주소로 넘긴다.
 * - 30분마다(cron) 자동 백업: worker/backup.ts (2026-12-12)
 */
import * as claim from '../functions/api/claim';
import * as health from '../functions/api/health';
import * as manifest from '../functions/api/manifest';
import * as nudgePush from '../functions/api/nudge-push';
import * as pushKey from '../functions/api/push-key';
import * as register from '../functions/api/register';
import * as restore from '../functions/api/restore';
import * as tossLogin from '../functions/api/toss-login';
import { BackupEnv, runBackup } from './backup';

type Env = Record<string, unknown> & { ASSETS: { fetch: (req: Request) => Promise<Response> } };
type Handler = (ctx: { request: Request; env: any }) => Promise<Response>;
type Mod = { onRequestGet?: Handler; onRequestPost?: Handler; onRequestOptions?: Handler };

const API: Record<string, Mod> = {
  claim,
  health,
  manifest,
  register,
  restore,
  'toss-login': tossLogin, // 토스 미니앱 자동 로그인 (CORS: 토스판 주소만)
  'nudge-push': nudgePush, // 찌르기 알림(토스 푸시) 보내기
  'push-key': pushKey, // 토스판 찌르기 알림 동의 → 식별키 저장
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      const mod = API[url.pathname.slice('/api/'.length).replace(/\/$/, '')];
      const fn =
        request.method === 'GET' || request.method === 'HEAD'
          ? mod?.onRequestGet
          : request.method === 'POST'
            ? mod?.onRequestPost
            : request.method === 'OPTIONS'
              ? mod?.onRequestOptions // CORS 미리 묻기 (토스판 → /api/toss-login)
              : undefined;
      if (!mod) return new Response('Not found', { status: 404 });
      if (!fn) return new Response('Method not allowed', { status: 405 });
      return fn({ request, env });
    }

    if (url.pathname.startsWith('/join/')) {
      return env.ASSETS.fetch(new Request(new URL('/join-code', url.origin), request));
    }

    return env.ASSETS.fetch(request);
  },

  // 자동 백업 (wrangler.jsonc triggers.crons). 실패해도 사이트에는 영향 없다
  async scheduled(_controller: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<void> {
    ctx.waitUntil(runBackup(env as unknown as BackupEnv).catch((e) => console.log('backup: 실패', String(e))));
  },
};
