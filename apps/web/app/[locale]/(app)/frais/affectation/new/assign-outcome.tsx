'use client';

import type { FeeAssignmentPreview } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { InstalmentTable } from '../instalment-table';

interface Props {
  preview: FeeAssignmentPreview;
  isForSeveralClasses: boolean;
}

/** « 25 élèves, 10 échéances de 80,000 TND, 800,000 TND par élève », then the detail. */
export function AssignOutcome({ preview, isForSeveralClasses }: Props) {
  const t = useSchoolTexts('fees');
  const { students, alreadyAssigned, cancelledBefore, perStudent } = preview;
  if (students.length === 0 && cancelledBefore.length === 0) {
    return <p className="text-sm">{t('give.nobody')}</p>;
  }
  return (
    <>
      {students.length > 0 && <Summary preview={preview} />}
      {alreadyAssigned > 0 && (
        <p className="text-sm">{t('give.already', { count: alreadyAssigned })}</p>
      )}
      {students.length > 0 && perStudent.installments.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">{t('give.schedule')}</h3>
          <InstalmentTable label={t('give.schedule')} instalments={perStudent.installments} />
        </div>
      )}
      {students.length > 0 && <Names preview={preview} withClass={isForSeveralClasses} />}
    </>
  );
}

function Summary({ preview: { students, perStudent } }: Pick<Props, 'preview'>) {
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
          tStudents('count', { count: students.length }),
          ...(count > 0 ? [parts] : []),
          t('give.each', { amount: money(total) }),
        ])}
      </p>
      <p className="text-sm">
        {total > 0
          ? t('give.inAll', { amount: money(total * students.length) })
          : t('owed.scholarship')}
      </p>
    </div>
  );
}

interface NamesProps extends Pick<Props, 'preview'> {
  withClass: boolean;
}

function Names({ preview: { students }, withClass }: NamesProps) {
  const t = useSchoolTexts('fees');
  const { list } = useFormats();
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium text-primary">{t('give.names')}</summary>
      <ul className="mt-2 gap-x-6 space-y-1 sm:columns-2">
        {students.map(({ id, name, className }) => (
          <li key={id} className="break-inside-avoid">
            {withClass && className ? list([name, className]) : name}
          </li>
        ))}
      </ul>
    </details>
  );
}
