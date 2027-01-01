'use client';

import { useTranslations } from 'next-intl';

import { SearchableList } from '@/components/crud/searchable-list';
import { RowLink, Td, Tr, UnderName, WIDE_ONLY } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import {
  EMPLOYEE_FILES_KEY,
  listEmployeeFiles,
  type EmployeeFileSummary,
} from '@/lib/api/legal-files';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { EmployeeName } from './employee-name';
import { StaffTable, TALL_ROW, type StaffColumn } from './staff-table';

/** What the law asks to know of everybody who is paid, teachers included, and what it still lacks. */
export function EmployeeFilesSection() {
  const t = useTranslations('legalFiles');
  const tStaff = useTranslations('hr');
  const list = usePagedList([...EMPLOYEE_FILES_KEY, 'list'], listEmployeeFiles);
  const columns: StaffColumn[] = [
    tStaff('employee'),
    { name: t('fields.jobTitle'), className: WIDE_ONLY },
    t('state'),
  ];
  return (
    <SearchableList
      title={t('title')}
      description={t('intro')}
      list={list}
      counted={(count) => t('count', { count })}
      searchLabel={tStaff('searchEmployee')}
      errorMessage={t('notLoaded')}
      emptyTitle={t('none')}
      emptyDescription={t('noneText')}
      skeletonCols={columns.length}
    >
      <StaffTable label={t('title')} columns={columns}>
        {list.items.map((file) => (
          <FileRow key={file.userId} file={file} />
        ))}
      </StaffTable>
    </SearchableList>
  );
}

function FileRow({ file }: { file: EmployeeFileSummary }) {
  const t = useTranslations('legalFiles');
  const { list } = useFormats();
  const isComplete = file.missing.length === 0;
  return (
    <Tr href={`/hr/employees/${file.userId}`} className={TALL_ROW}>
      <Td className="font-medium text-foreground">
        <RowLink>
          <EmployeeName of={file} />
        </RowLink>
        {file.jobTitle && <UnderName>{file.jobTitle}</UnderName>}
      </Td>
      <Td className={WIDE_ONLY}>{file.jobTitle}</Td>
      <Td>
        <StatusChip role={isComplete ? 'positive' : 'caution'}>
          {t(isComplete ? 'complete' : 'incomplete')}
        </StatusChip>
        {!isComplete && (
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            {t('missing', { what: list(file.missing.map((need) => t(`needs.${need}`))) })}
          </p>
        )}
      </Td>
    </Tr>
  );
}
