'use client';

import { StudentMultiSelect } from '@/components/students/student-multi-select';
import type { FeeAssignmentPreview } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { InstalmentTable } from '../instalment-table';

interface Props {
  preview: FeeAssignmentPreview;
  isForSeveralClasses: boolean;
  /** Those of the preview who are kept, by id. */
  chosen: string[];
  onChoose: (chosen: string[]) => void;
  isDisabled: boolean;
}

/** « 25 élèves, 10 échéances de 80,000 TND, 800,000 TND par élève », then the detail. */
export function AssignOutcome(props: Props) {
  const { preview, isForSeveralClasses, chosen, onChoose, isDisabled } = props;
  const t = useSchoolTexts('fees');
  const { list } = useFormats();
  const { students, alreadyAssigned, cancelledBefore, perStudent } = preview;
  if (students.length === 0 && cancelledBefore.length === 0) {
    return <p className="text-sm">{t('give.nobody')}</p>;
  }
  return (
    <>
      {chosen.length > 0 && <Summary count={chosen.length} perStudent={perStudent} />}
      {students.length > 0 && chosen.length === 0 && (
        <p className="font-medium">{t('give.chooseOne')}</p>
      )}
      {alreadyAssigned > 0 && (
        <p className="text-sm">{t('give.already', { count: alreadyAssigned })}</p>
      )}
      {students.length > 0 && (
        <StudentMultiSelect
          students={students.map(({ id, name, className }) => ({
            id,
            name: isForSeveralClasses && className ? list([name, className]) : name,
          }))}
          value={chosen}
          onChange={onChoose}
          disabled={isDisabled}
        />
      )}
      {students.length > 0 && perStudent.installments.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">{t('give.schedule')}</h3>
          <InstalmentTable label={t('give.schedule')} instalments={perStudent.installments} />
        </div>
      )}
    </>
  );
}

interface SummaryProps extends Pick<FeeAssignmentPreview, 'perStudent'> {
  /** How many pupils. */
  count: number;
}

function Summary({ count: pupils, perStudent }: SummaryProps) {
  const t = useSchoolTexts('fees');
  const tStudents = useSchoolTexts('students');
  const { list, money } = useFormats();
  const { total, installments } = perStudent;
  const count = installments.length;
  const first = installments[0]?.amount;
  const isEven = installments.every(({ amount }) => amount === first);
  const parts = isEven
    ? t('give.equal', { count, amount: money(first ?? 0) })
    : t('give.several', { count });
  return (
    <div className="space-y-1">
      <p className="font-medium">
        {list([
          tStudents('count', { count: pupils }),
          ...(count > 0 ? [parts] : []),
          t('give.each', { amount: money(total) }),
        ])}
      </p>
      <p className="text-sm">
        {total > 0 ? t('give.inAll', { amount: money(total * pupils) }) : t('owed.scholarship')}
      </p>
    </div>
  );
}
