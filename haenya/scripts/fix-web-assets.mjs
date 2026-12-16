// (Workers로 옮긴 뒤에도 옛 주소 Pages가 같은 결과를 올리므로 그대로 둔다.)
// Cloudflare Pages는 이름이 node_modules 인 폴더를 올리지 않는다.
// expo export 결과의 dist/assets/node_modules 를 dist/assets/_m 으로 옮기고, 참조하는 경로도 바꾼다.
import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// 인자로 폴더를 받는다(토스판: dist-toss). 없으면 웹판 dist
const dist = process.argv[2] ? new URL(`../${process.argv[2]}/`, import.meta.url).pathname : new URL('../dist/', import.meta.url).pathname;
const from = join(dist, 'assets/node_modules');
// Workers(worker/index.ts)는 /join/* 에 이 사본을 내준다. 정적 파일 처리기가 '[code]' 같은 대괄호 이름을
// 제대로 못 찾아서(같은 주소로 계속 넘김) 대괄호 없는 이름으로 한 장 더 둔다.
copyFileSync(join(dist, 'join/[code].html'), join(dist, 'join-code.html'));
// 없는 주소(/hoem 등)는 404.html을 404 상태로 내준다(wrangler.jsonc not_found_handling "404-page", 옛 Pages도 404.html을 알아서 씀).
// 예전엔 첫 화면 HTML을 대신 내줘서 화면이 바뀌며 React 오류(#418)가 났다.
if (existsSync(join(dist, '+not-found.html'))) copyFileSync(join(dist, '+not-found.html'), join(dist, '404.html'));

// 페이지 전용 링크 미리보기(웹만, 2026-12-16): +html.tsx 는 모든 화면이 같은 미리보기라 빌드 뒤 그 화면 HTML만 바꾼다.
// 그림 원본 assets/brand/og-2027.html → node assets/brand/render.cjs → public/og-2027.png
const PAGE_OG = {
  '2027.html': {
    title: '1월 1일 말고 오늘부터.',
    description: '새해 운동, 미리 몸 풀어두자. 안 한 친구는 단톡방에서 찌른다.',
    image: 'og-2027.png',
  },
};
if (!process.argv[2]) {
  const esc = (t) => t.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  for (const [file, m] of Object.entries(PAGE_OG)) {
    const p = join(dist, file);
    if (!existsSync(p)) continue;
    const t = readFileSync(p, 'utf8')
      .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${esc(m.title)}"`)
      .replace(/(<meta property="og:description" content=")[^"]*"/, `$1${esc(m.description)}"`)
      .replace(/(<meta name="description" content=")[^"]*"/, `$1${esc(m.description)}"`)
      .replace(/(<meta property="og:image" content="[^"]*\/)og\.png"/, `$1${m.image}"`);
    writeFileSync(p, t);
  }
}

if (!existsSync(from)) {
  console.log('fix-web-assets: 옮길 것 없음');
  process.exit(0);
}
renameSync(from, join(dist, 'assets/_m'));

let changed = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|css|json)$/.test(name)) {
      const s = readFileSync(p, 'utf8');
      const t = s.replaceAll('/assets/node_modules/', '/assets/_m/');
      if (t !== s) {
        writeFileSync(p, t);
        changed++;
      }
    }
  }
};
walk(dist);
console.log(`fix-web-assets: assets/node_modules → assets/_m (${changed}개 파일 경로 수정)`);
