import { router } from 'expo-router';
import { useState } from 'react';
import { registerDevice } from './device-auth';
import { funnelStep } from './funnel';
import { useSession } from './session';
import { NAME } from '../copy/start';

/**
 * 웹 첫 화면(/)·홍보 페이지(/2027)의 시작 버튼 (사용자 결정 2026-12-17: 바로 가입시키지 않고, 첫 화면 한 장만 지나면 시작).
 * 이 기기에 이름 없는 계정만 만들고 → /create-group("내 그룹") → 캐릭터 → 홈. 이름·약관은 첫 사진 올릴 때(NameSheet).
 * busy 동안은 부르는 화면이 "로그인했으면 보내기"를 하지 않게 한다(새로 고친 상태로 한 번만 이동).
 */
export function useGuestStart() {
  const s = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // next: 첫 화면 [했다]는 바로 카메라('/checkin'), [아직] → 둘러보기만은 홈('/home'). 캐릭터는 첫 인증 뒤 홈이 띄운다 (2026-12-19)
  const start = async (next?: '/checkin' | '/home') => {
    funnelStep('start');
    setBusy(true);
    setError('');
    try {
      await registerDevice({ family: '', given: '' });
      await s.refresh();
      router.replace((next ? `/create-group?next=${next}` : '/create-group') as never);
    } catch {
      setError(NAME.startFailed);
      setBusy(false);
    }
  };
  return { start, busy, error };
}
