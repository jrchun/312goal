/**
 * Metro(화면 코드 묶는 도구) 설정.
 *
 * 토스 미니앱판(EXPO_PUBLIC_TARGET=toss, `npm run build:ait`)에서만: `src/toss/` 아래에 같은 경로의 파일이 있으면
 * 원래 파일 대신 그걸 쓴다(갈아 끼우기). 예) src/lib/kakao.web.ts → src/toss/lib/kakao.ts
 *   - 경로는 src/ 기준 같은 자리, 파일 이름의 .web/.native 는 빼고 맞춘다.
 *   - 토스판 파일 안에서 원래 파일을 불러오면(예: '../../lib/invite') 원래 파일이 그대로 온다(자기 자신으로 안 돈다).
 *   - 웹판 빌드에서는 src/toss/ 를 아예 보지 않는다.
 * 나중에 토스판을 별도 앱으로 떼어 낼 때: 이 폴더를 복사하고 src/toss/ 의 파일을 같은 자리에 덮어쓰면 된다(docs/toss-miniapp.md).
 * 주의: src/app/ (화면 주소) 파일은 갈아 끼우지 않는다. 화면 안의 부품(components·lib)을 갈아 끼운다.
 */
const fs = require('fs');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const IS_TOSS = process.env.EXPO_PUBLIC_TARGET === 'toss';

if (IS_TOSS) {
  // 토스판은 묶은 결과 저장소를 웹판과 따로 쓴다(웹판 결과가 섞이지 않게). 처음부터 다시 묶을지는 scripts/build-ait.sh가 정한다
  const { FileStore } = require('metro-cache');
  config.cacheStores = [new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro-toss') })];

  const SRC = path.join(__dirname, 'src') + path.sep;
  const TOSS = path.join(__dirname, 'src', 'toss') + path.sep;
  const APP = path.join(__dirname, 'src', 'app') + path.sep;
  const EXTS = ['.tsx', '.ts'];

  /** 원래 파일 → 토스판 파일(있으면) */
  const overrideFor = (file) => {
    if (!file.startsWith(SRC) || file.startsWith(TOSS) || file.startsWith(APP)) return null;
    const rel = file.slice(SRC.length).replace(/\.(tsx|ts|jsx|js)$/, '').replace(/\.(web|native|ios|android)$/, '');
    for (const ext of EXTS) {
      const cand = path.join(TOSS, rel + ext);
      if (fs.existsSync(cand)) return cand;
    }
    return null;
  };

  const upstream = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const res = (upstream ?? context.resolveRequest)(context, moduleName, platform);
    if (res.type !== 'sourceFile') return res;
    const o = overrideFor(res.filePath);
    // 토스판 파일이 원래 파일을 부르는 경우는 그대로 둔다
    if (!o || o === context.originModulePath) return res;
    return { type: 'sourceFile', filePath: o };
  };
}

module.exports = config;
