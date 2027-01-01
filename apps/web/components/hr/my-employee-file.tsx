'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { DetailSection } from '@/components/crud/detail-page';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useEmployeeFile, type EmployeeFile } from '@/lib/api/legal-files';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

/** An employee checks what the school recorded about them. Only the direction writes it. */
export function MyEmployeeFile() {
  const t = useTranslations('legalFiles');
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const { data: file, isLoading, refetch } = useEmployeeFile(userId);
  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (!file) return <ErrorRetry message={t('own.notLoaded')} onRetry={refetch} />;
  return (
    <div className="max-w-[44rem] space-y-8">
      <p className="text-muted-foreground">{t('own.intro')}</p>
      <WhatIsKept file={file} />
    </div>
  );
}

function WhatIsKept({ file }: { file: EmployeeFile }) {
  const t = useTranslations('legalFiles');
  const { day, number } = useFormats();
  const onDay = (written: string | null) => written && day(written);
  return (
    <>
      <DetailSection title={t('sections.identity')}>
        <Facts
          facts={[
            [t('fields.idCardNumber'), digits(file.idCardNumber)],
            [t('fields.birthDate'), onDay(file.birthDate)],
            [t('fields.cnssNumber'), digits(file.cnssNumber)],
            [t('fields.insuredName'), file.insuredName ?? file.employeeName],
            [t('fields.address'), file.address],
          ]}
        />
      </DetailSection>
      <DetailSection title={t('sections.work')}>
        <Facts
          facts={[
            [t('fields.jobTitle'), file.jobTitle],
            [t('fields.category'), file.category],
            [t('fields.hireDate'), onDay(file.hireDate)],
          ]}
        />
      </DetailSection>
      <DetailSection title={t('sections.family')}>
        <Facts
          facts={[
            [t('fields.isHeadOfFamily'), t(file.isHeadOfFamily ? 'yes' : 'no')],
            [t('fields.dependentChildren'), number(file.dependentChildren)],
            [t('fields.studentChildren'), number(file.studentChildren)],
            [t('fields.disabledChildren'), number(file.disabledChildren)],
            [t('fields.familyProofsOn'), onDay(file.familyProofsOn)],
            [t('fields.taxRegime'), t(`taxRegimes.${file.taxRegime}`)],
          ]}
        />
      </DetailSection>
      <DetailSection title={t('sections.payment')}>
        <Facts
          facts={[
            [t('fields.paymentMode'), file.paymentMode && t(`paymentModes.${file.paymentMode}`)],
            [t('fields.rib'), digits(file.rib)],
          ]}
        />
      </DetailSection>
    </>
  );
}

/** A number keeps its order in an Arabic page. */
const digits = (written: string | null): ReactNode =>
  written && (
    <bdi dir="ltr" className="tabular-nums">
      {written}
    </bdi>
  );

function Facts({ facts }: { facts: readonly (readonly [name: string, value: ReactNode])[] }) {
  const t = useTranslations('legalFiles');
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {facts.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{name}</dt>
          <dd className="break-words font-medium text-foreground">{value || t('notSaid')}</dd>
        </div>
      ))}
    </dl>
  );
}
