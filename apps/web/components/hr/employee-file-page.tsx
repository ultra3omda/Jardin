'use client';

import { useTranslations } from 'next-intl';

import { DetailPage } from '@/components/crud/detail-page';
import { BackLink } from '@/components/ui/back-link';
import { Elsewhere, wayTo } from '@/components/ui/elsewhere';
import { ErrorRetry } from '@/components/ui/error-retry';
import { StatusChip } from '@/components/ui/status-chip';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useEmployeeFile } from '@/lib/api/legal-files';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { EmployeeFileForm } from './employee-file-form';

const ALL_FILES = '/hr?tab=files';

/** The legal file of one employee, for the direction to fill in. */
export function EmployeeFilePage({ userId }: { userId: string }) {
  const t = useTranslations('hr');
  const role = useAuthStore((s) => s.user?.role);
  if (role !== 'SCHOOL_ADMIN' && role !== 'SUPER_ADMIN') {
    return (
      <Elsewhere
        title={t('title')}
        text={t.rich('onlyDirection', { link: wayTo('/mon-dossier') })}
      />
    );
  }
  return <FileOf userId={userId} />;
}

function FileOf({ userId }: { userId: string }) {
  const t = useTranslations('legalFiles');
  const { data: file, isLoading, refetch } = useEmployeeFile(userId);
  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (!file) {
    return (
      <div className="space-y-6">
        <BackLink href={ALL_FILES} label={t('back')} />
        <ErrorRetry message={t('fileNotLoaded')} onRetry={refetch} />
      </div>
    );
  }
  return (
    <DetailPage
      backHref={ALL_FILES}
      backLabel={t('back')}
      title={file.employeeName}
      subtitle={t('fileIntro')}
      status={!file.employeeActive && <StatusChip role="neutral">{t('hasLeft')}</StatusChip>}
    >
      <EmployeeFileForm file={file} />
    </DetailPage>
  );
}
