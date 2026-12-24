import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { Homework } from '@/lib/api/homework';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export type HomeworkAction = 'edit' | 'delete';

export interface HomeworkTableProps {
  items: Homework[];
  onOpen: (action: HomeworkAction, homework: Homework) => void;
}

const CELL = 'px-4 py-3 text-sm';

export function HomeworkTable({ items, onOpen }: HomeworkTableProps) {
  const t = useTranslations('homework');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const columns = [
    tField('title'),
    tField('class'),
    tField('subject'),
    t('dueDate'),
    t('handedIn'),
    tCommon('actions'),
  ];
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-muted/50">
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((homework) => (
            <HomeworkRow key={homework.id} homework={homework} onOpen={onOpen} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HomeworkRow({
  homework,
  onOpen,
}: { homework: Homework } & Pick<HomeworkTableProps, 'onOpen'>) {
  const t = useTranslations('homework');
  const tCommon = useTranslations('common');
  const { day } = useFormats();
  const { id, title, className, subjectName, dueDate, submissionCount, submittedCount } = homework;
  const nameOf = (label: string) => tCommon('labelled', { label, value: title });
  return (
    <tr className="hover:bg-muted/30">
      <td className={`${CELL} font-medium`}>{title}</td>
      <td className={`${CELL} text-muted-foreground`}>{className}</td>
      <td className={`${CELL} text-muted-foreground`}>{subjectName}</td>
      <td className={`${CELL} tabular-nums text-muted-foreground`}>{day(dueDate)}</td>
      <td className={`${CELL} whitespace-nowrap tabular-nums`}>
        {submissionCount === 0 ? t('notFollowed') : t('handedInCount', { count: submittedCount })}
      </td>
      <td className={CELL}>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/homework/${id}`} aria-label={nameOf(t('follow'))}>
              {t('follow')}
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={nameOf(tCommon('edit'))}
            onClick={() => onOpen('edit', homework)}
          >
            {tCommon('edit')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={nameOf(tCommon('delete'))}
            onClick={() => onOpen('delete', homework)}
          >
            {tCommon('delete')}
          </Button>
        </div>
      </td>
    </tr>
  );
}
