import { useTranslation } from 'react-i18next';

import { Notice } from '@klasso/ui-mobile';
import type { LoginFailure } from '@/lib/auth/login-flow';

/** Why an attempt failed. */
export type LoginProblem = 'notInSchool' | LoginFailure;

/** What was typed is wrong: said under the password, where it is corrected. */
const TYPED_WRONG: readonly LoginProblem[] = ['invalidCredentials', 'notInSchool'];
/** Nothing to correct: only to wait before another try. */
const TO_WAIT_FOR: readonly LoginProblem[] = ['locked', 'tooManyTries'];

export const isTypedWrong = (problem: LoginProblem | null): boolean =>
  problem !== null && TYPED_WRONG.includes(problem);

/** A refusal that no field explains, read out as soon as it appears, with what to do about it. */
export function LoginTrouble({ problem }: { problem: LoginProblem | null }) {
  const { t } = useTranslation();
  if (problem === null || isTypedWrong(problem)) return null;
  return (
    <Notice role={TO_WAIT_FOR.includes(problem) ? 'caution' : 'negative'} accessibilityRole="alert">
      {t(`auth.failures.${problem}`)}
    </Notice>
  );
}
