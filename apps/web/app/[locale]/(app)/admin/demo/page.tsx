'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { ResourceListPage } from '@/components/crud/resource-list-page';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { LongText } from '@/components/ui/long-text';
import { WideTable } from '@/components/ui/wide-table';
import {
  DEMO_STATUSES,
  listDemoRequests,
  updateDemoStatus,
  type DemoRequestAdmin,
  type DemoStatus,
} from '@/lib/api/admin-demo';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { isStudentsCountRange, STUDENTS_COUNT_TEXTS } from '@/lib/school/students-count';
import { useToast } from '@/lib/ui/use-toast';
import { cn } from '@/lib/utils';

import { RequestContact } from './request-contact';

const ADMIN_DEMO_KEY = ['admin', 'demo'] as const;
const ADMIN_OVERVIEW_KEY = ['admin', 'overview'] as const;

const CELL = 'px-4 py-3 align-top text-muted-foreground';

function isDemoStatus(value: string): value is DemoStatus {
  return (DEMO_STATUSES as readonly string[]).includes(value);
}

export default function AdminDemoPage() {
  const t = useTranslations('platform.demo');
  const demo = useResource(ADMIN_DEMO_KEY, listDemoRequests);
  const requests = demo.data ?? [];

  return (
    <ResourceListPage
      title={t('title')}
      description={t('intro')}
      isLoading={demo.isLoading}
      isError={demo.isError}
      isEmpty={requests.length === 0}
      onRetry={demo.refetch}
      errorMessage={t('notLoaded')}
      emptyTitle={t('none')}
      emptyDescription={t('noneText')}
      skeletonCols={6}
    >
      <RequestsTable requests={requests} />
    </ResourceListPage>
  );
}

function RequestsTable({ requests }: { requests: DemoRequestAdmin[] }) {
  const t = useTranslations('platform.demo');
  const tSchools = useTranslations('schools');
  const tFields = useTranslations('fields');
  const { dayOf } = useFormats();
  return (
    <WideTable label={t('title')}>
      <thead>
        <tr className="border-b bg-slate-50 text-xs font-semibold text-navy-700">
          <Th>{tSchools('school')}</Th>
          <Th>{t('contact')}</Th>
          <Th>{t('size')}</Th>
          <Th>{t('message')}</Th>
          <Th>{t('receivedOn')}</Th>
          <Th>{tFields('status')}</Th>
        </tr>
      </thead>
      <tbody>
        {requests.map((request) => (
          <tr key={request.requestId} className="border-b last:border-0">
            <td className={cn(CELL, 'min-w-32 font-medium text-navy-900')}>
              <bdi>{request.schoolName}</bdi>
            </td>
            <td className={cn(CELL, 'min-w-48')}>
              <RequestContact request={request} />
            </td>
            <td className={cn(CELL, 'min-w-28')}>
              <SchoolSize studentsCount={request.studentsCount} />
            </td>
            <td className={cn(CELL, 'min-w-64 max-w-md')}>
              {request.message ? (
                <LongText text={request.message} about={request.schoolName} />
              ) : (
                '—'
              )}
            </td>
            <td className={cn(CELL, 'whitespace-nowrap')}>{dayOf(request.receivedAt)}</td>
            <td className={CELL}>
              <StatusField request={request} />
            </td>
          </tr>
        ))}
      </tbody>
    </WideTable>
  );
}

function Th({ children }: { children: string }) {
  return (
    <th scope="col" className="px-4 py-3 text-start">
      {children}
    </th>
  );
}

/** In the words that the prospect chose. The oldest requests hold a plain number. */
function SchoolSize({ studentsCount }: Pick<DemoRequestAdmin, 'studentsCount'>) {
  const t = useTranslations('landing.demoForm.studentsCountOptions');
  const { number } = useFormats();
  if (studentsCount === null) return '—';
  if (isStudentsCountRange(studentsCount)) return t(STUDENTS_COUNT_TEXTS[studentsCount]);
  return /^\d+$/.test(studentsCount) ? number(Number(studentsCount)) : studentsCount;
}

/** Where a request stands. The answer is saved as soon as it is chosen. */
function StatusField({ request }: { request: DemoRequestAdmin }) {
  const t = useTranslations('platform.demo');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const change = useMutation({
    mutationFn: (status: DemoStatus) =>
      updateDemoStatus(requireToken(accessToken), request.requestId, { status }),
    onSuccess: ({ status }) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_DEMO_KEY });
      void queryClient.invalidateQueries({ queryKey: ADMIN_OVERVIEW_KEY });
      toast.success(t('updated', { status: t(`states.${status}`) }));
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <select
      value={request.status}
      aria-label={tCommon('labelled', { label: tFields('status'), value: request.schoolName })}
      disabled={change.isPending}
      onChange={({ target }) => isDemoStatus(target.value) && change.mutate(target.value)}
      className={cn(SELECT_CLASS, 'w-auto')}
    >
      {DEMO_STATUSES.map((status) => (
        <option key={status} value={status}>
          {t(`states.${status}`)}
        </option>
      ))}
    </select>
  );
}
