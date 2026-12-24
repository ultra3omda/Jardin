import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { changePassword } from '@/lib/api/auth';
import { useSendOnce } from '@/lib/api/use-send-once';

/** What the server asks of a password somebody chooses. */
export const NEW_PASSWORD_MIN = 12;

const EMPTY = { current: '', chosen: '', again: '' };

type Typed = typeof EMPTY;

/** What is typed to choose a new password. Once it is saved, the app is back on its sign-in page. */
export function usePasswordForm() {
  const { t } = useTranslation();
  const [typed, setTyped] = useState(EMPTY);
  const [problems, setProblems] = useState<Partial<Typed>>({});
  const saving = useMutation({ mutationFn: changePassword });
  const saveOnce = useSendOnce(saving.mutateAsync);

  function problemsOf({ current, chosen, again }: Typed): Partial<Typed> {
    if (!current) return { current: t('profile.password.missing') };
    if (chosen.length < NEW_PASSWORD_MIN) {
      return { chosen: t('profile.password.tooShort', { min: NEW_PASSWORD_MIN }) };
    }
    return again === chosen ? {} : { again: t('profile.password.different') };
  }

  return {
    typed,
    problems,
    saving,
    change: (part: Partial<Typed>) => setTyped((before) => ({ ...before, ...part })),
    save: () => {
      const found = problemsOf(typed);
      setProblems(found);
      if (Object.keys(found).length > 0) return;
      saveOnce({ currentPassword: typed.current, newPassword: typed.chosen });
    },
  };
}
