/** DB 함수가 던지는 오류 코드 → 화면 문구. 문구는 src/copy/errors.ts (토스판은 src/toss/copy/errors.ts) */
import { fallbackError, messages } from '../copy/errors';

export function errorMessage(error: unknown): string {
  const code = (error as { message?: string } | null)?.message?.trim() ?? '';
  return messages[code] ?? fallbackError;
}
