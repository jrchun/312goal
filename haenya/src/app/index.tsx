import { Landing } from '../components/Landing';

/**
 * 첫 화면 (/). 내용은 Landing 부품에 있다 — 토스판은 src/toss/components/Landing.tsx 로 갈아 끼운다
 * (화면 주소 파일 src/app/ 은 갈아 끼울 수 없어서 부품으로 뺐다).
 */
export default function Index() {
  return <Landing />;
}
