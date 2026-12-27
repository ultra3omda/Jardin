import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { SubjectName } from '@/components/classes/subject-mark';
import {
  RowLink,
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
  UnderName,
  WIDE_ONLY,
} from '@/components/ui/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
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
        <Th className={WIDE_ONLY}>{tField('class')}</Th>
        <Th className={WIDE_ONLY}>{tField('subject')}</Th>
        <Th className={WIDE_ONLY}>{t('dueDate')}</Th>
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
  const { day, list } = useFormats();
  const { id, title, className, subjectName, dueDate, submissionCount, submittedCount } = homework;
  return (
    <Tr href={`/homework/${id}`}>
      <Td className="py-2 font-medium text-foreground">
        <RowLink>{title}</RowLink>
        <UnderName>{list([className, subjectName, day(dueDate)])}</UnderName>
      </Td>
      <Td className={cn(WIDE_ONLY, 'text-muted-foreground')}>{className}</Td>
      <Td className={cn(WIDE_ONLY, 'text-muted-foreground')}>
        {subjectName && <SubjectName subject={subjectName} />}
      </Td>
      <Td className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums text-muted-foreground')}>
        {day(dueDate)}
      </Td>
      <Td className="whitespace-nowrap tabular-nums">
        {submissionCount === 0 ? (
          <span className="text-muted-foreground">{t('notFollowed')}</span>
        ) : (
          t('handedInCount', { count: submittedCount })
        )}
      </Td>
      <Td className="py-1">
        <EditMenu
          name={title}
          onEdit={() => onOpen('edit', homework)}
          onDelete={() => onOpen('delete', homework)}
        />
      </Td>
    </Tr>
  );
}
