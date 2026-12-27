import { haptic } from '@klasso/ui-mobile';

/** Tells the hand that the school has recorded what was sent: felt once the answer is there. */
export async function recorded<T>(sent: Promise<T>): Promise<T> {
  const answer = await sent;
  haptic('success');
  return answer;
}
