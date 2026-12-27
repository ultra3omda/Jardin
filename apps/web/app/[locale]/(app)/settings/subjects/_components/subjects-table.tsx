'use client';

import { Archive, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SubjectName } from '@/components/classes/subject-mark';
import {
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
  UnderName,
  WIDE_ONLY,
} from '@/components/ui/data-table';
import { RowMenu } from '@/components/ui/row-menu';
import type { SchoolSubject } from '@/lib/api/subjects';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

interface SubjectsTableProps {
  subjects: SchoolSubject[];
  onEdit: (subject: SchoolSubject) => void;
  /** Deletes a subject that nothing uses, archives any other. */
  onRemove: (subject: SchoolSubject) => void;
}

export function SubjectsTable({ subjects, ...actions }: SubjectsTableProps): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  return (
    <Table label={t('title')}>
      <TableHead>
        <Th>{tField('subject')}</Th>
        <Th className={WIDE_ONLY}>{t('levels')}</Th>
        <Th isNumber>{t('coefficient')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {subjects.map((subject) => (
          <SubjectRow key={subject.id} subject={subject} {...actions} />
        ))}
      </TableBody>
    </Table>
  );
}

/** The name of a row, said with each of its cells: the look of `Td`, in a heading. */
const ROW_NAME =
  'h-11 border-t border-hairline px-3 py-2 text-start font-medium text-foreground md:px-4';

type SubjectRowProps = Omit<SubjectsTableProps, 'subjects'> & { subject: SchoolSubject };

function SubjectRow({ subject, onEdit, onRemove }: SubjectRowProps): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const { list, mark } = useFormats();
  return (
    <Tr>
      <th scope="row" className={ROW_NAME}>
        <SubjectName subject={subject.name} emoji={subject.emoji} />
        <UnderName>{list(subject.levels) || t('allLevels')}</UnderName>
      </th>
      <Td className={cn(WIDE_ONLY, 'py-2')}>
        <Levels levels={subject.levels} />
      </Td>
      <Td isNumber>{mark(subject.coefficient)}</Td>
      <Td className="py-1 text-end">
        <RowMenu
          name={subject.name}
          actions={[
            { label: tCommon('edit'), icon: Pencil, onSelect: () => onEdit(subject) },
            subject.isUsed
              ? { label: t('archive'), icon: Archive, onSelect: () => onRemove(subject) }
              : {
                  label: tCommon('delete'),
                  icon: Trash2,
                  onSelect: () => onRemove(subject),
                  isDestructive: true,
                },
          ]}
        />
      </Td>
    </Tr>
  );
}

function Levels({ levels }: { levels: string[] }): JSX.Element {
  const t = useTranslations('subjects');
  if (levels.length === 0) {
    return <span className="text-muted-foreground">{t('allLevels')}</span>;
  }
  return (
    <ul className="flex flex-wrap gap-1">
      {levels.map((level) => (
        <li key={level} className="rounded-sm bg-sunken px-2 py-0.5 text-sm text-foreground">
          {level}
        </li>
      ))}
    </ul>
  );
}
