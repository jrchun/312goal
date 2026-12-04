// 토스 미니앱 검수 규칙 "eval 금지"(외부 코드 실행) 대비: 번들에 남은 쓰이지 않는 eval 두 곳을 막는다.
//  1) Metro의 fetchThenEvalAsync — 브라우저는 <script>로 조각을 불러서 이 길을 안 탄다(서버 렌더링용).
//  2) uuid의 eval('require') — crypto·window가 둘 다 없을 때(Node)만 쓴다.
// 토스판 빌드(scripts/build-ait.sh)에서만 부른다. 남은 eval이 있으면 실패시켜 알린다.
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] ?? 'dist-toss', '_expo/static/js/web');
const swaps = [
  ['return eval(body)', "throw new Error('split bundle eval disabled')"],
  ["eval('require')('node:crypto').randomUUID()", "(()=>{throw new Error('crypto unavailable')})()"],
];
let left = [];
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
  const p = path.join(dir, f);
  let s = fs.readFileSync(p, 'utf8');
  const before = s;
  for (const [a, b] of swaps) s = s.split(a).join(b);
  if (s !== before) fs.writeFileSync(p, s);
  if (/(^|[^\w$.])eval\s*\(/.test(s)) left.push(f);
}
if (left.length) {
  console.error('eval이 남은 파일:', left.join(', '));
  process.exit(1);
}
console.log('strip-eval: 남은 eval 없음');
