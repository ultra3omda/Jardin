import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { RowLink, Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import type { Homework } from '@/lib/api/homework';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export type HomeworkAction = 'edit' | 'delete';

export interface HomeworkTableProps {
  items: Homework[];
  onOpen: (action: HomeworkAction, homework: Homework) => void;
}

/** The homework given, one per row. A row leads to what was handed in for it. */
export function HomeworkTable({ items, onOpen }: HomeworkTableProps) {
  const t = useTranslations('homework');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  return (
    <Table label={t('title')}>
      <TableHead>
        <Th>{tField('title')}</Th>
        <Th>{tField('class')}</Th>
        <Th>{tField('subject')}</Th>
        <Th>{t('dueDate')}</Th>
        <Th>{t('handedIn')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {items.map((homework) => (
          <HomeworkRow key={homework.id} homework={homework} onOpen={onOpen} />
        ))}
      </TableBody>
    </Table>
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
    <Tr href={`/homework/${id}`}>
      <Td className="font-medium text-foreground">
        <RowLink>{title}</RowLink>
      </Td>
      <Td className="text-muted-foreground">{className}</Td>
      <Td className="text-muted-foreground">{subjectName}</Td>
      <Td className="whitespace-nowrap tabular-nums text-muted-foreground">{day(dueDate)}</Td>
      <Td className="whitespace-nowrap tabular-nums">
        {submissionCount === 0 ? (
          <span className="text-muted-foreground">{t('notFollowed')}</span>
        ) : (
          t('handedInCount', { count: submittedCount })
        )}
      </Td>
      <Td className="py-1">
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={nameOf(tCommon('edit'))}
            onClick={() => onOpen('edit', homework)}
          >
            {tCommon('edit')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-negative"
            aria-label={nameOf(tCommon('delete'))}
            onClick={() => onOpen('delete', homework)}
          >
            {tCommon('delete')}
          </Button>
        </div>
      </Td>
    </Tr>
  );
}
