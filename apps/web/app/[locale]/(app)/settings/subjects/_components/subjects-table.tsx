'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import type { SchoolSubject } from '@/lib/api/subjects';
import { useFormats } from '@/lib/i18n/use-formats';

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
        <Th>{t('levels')}</Th>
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
const ROW_NAME = 'h-11 border-t border-hairline px-4 text-start font-medium text-foreground';

type SubjectRowProps = Omit<SubjectsTableProps, 'subjects'> & { subject: SchoolSubject };

function SubjectRow({ subject, onEdit, onRemove }: SubjectRowProps): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const { mark } = useFormats();
  const nameOf = (label: string) => tCommon('labelled', { label, value: subject.name });
  const removal = subject.isUsed ? t('archive') : tCommon('delete');
  return (
    <Tr>
      <th scope="row" className={ROW_NAME}>
        {subject.emoji && <span aria-hidden="true">{subject.emoji} </span>}
        {subject.name}
      </th>
      <Td className="py-2">
        <Levels levels={subject.levels} />
      </Td>
      <Td isNumber>{mark(subject.coefficient)}</Td>
      <Td className="py-1">
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label={nameOf(tCommon('edit'))}
            onClick={() => onEdit(subject)}
          >
            {tCommon('edit')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={nameOf(removal)}
            onClick={() => onRemove(subject)}
          >
            {removal}
          </Button>
        </div>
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
