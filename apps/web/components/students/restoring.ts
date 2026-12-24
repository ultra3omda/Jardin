import { useFeeWrite } from '@/lib/api/fees';
import { restoreStudent, type OwedAgain, type RestoredStudent } from '@/lib/api/students';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/**
 * Brings archived pupils back. The instalments that the archiving had cancelled come back with
 * them: `said` tells it in the same breath, and the screens about fees are read again.
 */
export function useRestoring() {
  const t = useSchoolTexts('students');
  const tFees = useSchoolTexts('fees');
  const { money } = useFormats();
  const { mutateAsync } = useFeeWrite(restoreStudent);

  const said = (names: string, restored: readonly RestoredStudent[]): string => {
    const back = t('restored', { count: restored.length, names });
    const again = restored.flatMap(({ owedAgain }) => owedAgain ?? []);
    if (again.length === 0) return back;
    const total = (of: keyof OwedAgain) => again.reduce((sum, each) => sum + each[of], 0);
    const late = total('late');
    const owed = { count: total('count'), amount: money(total('amount')), late };
    return `${back} ${tFees(late > 0 ? 'leaving.backLate' : 'leaving.back', owed)}`;
  };
  return { restore: (_token: string, id: string) => mutateAsync(id), said };
}
