// 링크 미리보기·아이콘 PNG를 brand.html에서 다시 만든다. 실행: node assets/brand/render.cjs (Playwright 필요)
const { chromium } = require('playwright');
const path = require('path');
const root = path.join(__dirname, '../..');
// 웹 아이콘 캐릭터: 기본 캐릭터(src/lib/mochi.ts DEFAULT_AVATAR) + 근력 자세, 바벨~허리(가로 12~115, 세로 8~120) 1배 PNG
const person = require('./person.cjs');
const ICON_SPEC = { pose: 'strength', hair: 'm_short_crop', hairColor: 'black', skin: 'light' };
const ICON_CROP = [12, 8, 104, 113];
(async () => {
  const b = await chromium.launch();
  {
    const P = person(ICON_SPEC);
    const s = await b.newPage();
    const url = await s.evaluate(([px, n, c]) => {
      const t = document.createElement('canvas'); t.width = t.height = n;
      t.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px), n, n), 0, 0);
      const o = document.createElement('canvas'); o.width = c[2]; o.height = c[3];
      o.getContext('2d').drawImage(t, c[0], c[1], c[2], c[3], 0, 0, c[2], c[3]);
      return o.toDataURL('image/png');
    }, [P.px, P.n, ICON_CROP]);
    require('fs').writeFileSync(path.join(__dirname, 'icon-person.png'), Buffer.from(url.split(',')[1], 'base64'));
    await s.close();
  }
  for (const v of ['web', 'toss']) {
    const p = await b.newPage();
    await p.goto('file://' + path.join(__dirname, 'brand.html') + '#' + v);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(800);
    await p.locator('#og').screenshot({ path: path.join(root, v === 'web' ? 'public/og.png' : 'public/og-toss.png') });
    if (v === 'toss') await p.locator('#tossicon').screenshot({ path: path.join(root, 'assets/brand/toss-logo-600.png') });
    else {
      // 600 원본을 각 크기로: 브라우저 확대 배율로 다시 찍는다
      for (const [file, size] of [['assets/icon.png', 1024], ['assets/brand/icon-600.png', 600], ['public/icon-512.png', 512], ['public/icon-192.png', 192], ['public/apple-touch-icon.png', 180], ['assets/brand/kakao-icon-128.png', 128], ['assets/favicon.png', 48]]) {
        const q = await b.newPage({ deviceScaleFactor: size / 600 });
        await q.goto('file://' + path.join(__dirname, 'brand.html') + '#web');
        await q.evaluate(() => document.fonts.ready);
        await q.waitForTimeout(500);
        await q.locator('#icon').screenshot({ path: path.join(root, file) });
        await q.close();
      }
    }
    await p.close();
  }
  {
    // /2027 홍보 페이지 미리보기 (2026-12-16): 세 명이 달린다. 달리기 자세, 'stand' 칸(가로 4~124, 세로 22~128)을 3배로
    const STAND = [4, 22, 120, 106];
    const runners = {
      b1: { pose: 'running', hair: 'm_spiky', hairColor: 'black', skin: 'tan' },
      b2: { pose: 'running', hair: 'f_ponytail', hairColor: 'black', skin: 'light' },
      lead: { pose: 'running', hair: 'f_bob', hairColor: 'brown', skin: 'light' },
    };
    const p = await b.newPage();
    await p.goto('file://' + path.join(__dirname, 'og-2027.html'));
    for (const [id, spec] of Object.entries(runners)) {
      const P = person(spec);
      await p.evaluate(([id, px, n, c]) => {
        const t = document.createElement('canvas'); t.width = t.height = n;
        t.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px), n, n), 0, 0);
        const o = document.createElement('canvas'); o.width = c[2]; o.height = c[3];
        o.getContext('2d').drawImage(t, c[0], c[1], c[2], c[3], 0, 0, c[2], c[3]);
        document.getElementById(id).src = o.toDataURL('image/png');
      }, [id, P.px, P.n, STAND]);
    }
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(800);
    await p.locator('#og').screenshot({ path: path.join(root, 'public/og-2027.png') });
    await p.close();
  }
  await b.close();
})();
