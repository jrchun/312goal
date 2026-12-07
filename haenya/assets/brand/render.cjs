// 링크 미리보기·아이콘 PNG를 brand.html에서 다시 만든다. 실행: node assets/brand/render.cjs (Playwright 필요)
const { chromium } = require('playwright');
const path = require('path');
const root = path.join(__dirname, '../..');
(async () => {
  const b = await chromium.launch();
  for (const v of ['web', 'toss']) {
    const p = await b.newPage();
    await p.goto('file://' + path.join(__dirname, 'brand.html') + '#' + v);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(800);
    await p.locator('#og').screenshot({ path: path.join(root, v === 'web' ? 'public/og.png' : 'public/og-toss.png') });
    if (v === 'toss') await p.locator('#icon').screenshot({ path: path.join(root, 'assets/brand/toss-logo-600.png') });
    else {
      // 600 원본을 각 크기로: 브라우저 확대 배율로 다시 찍는다
      for (const [file, size] of [['assets/icon.png', 1024], ['public/icon-512.png', 512], ['public/icon-192.png', 192], ['public/apple-touch-icon.png', 180], ['assets/brand/kakao-icon-128.png', 128], ['assets/favicon.png', 48]]) {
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
  await b.close();
})();
