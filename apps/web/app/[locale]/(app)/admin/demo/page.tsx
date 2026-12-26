'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { LongText } from '@/components/ui/long-text';
import { Select } from '@/components/ui/select';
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

/** A request takes several lines: its cells start at the top, with room around them. */
const CELL = 'py-3 align-top text-muted-foreground';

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
    <Table label={t('title')}>
      <TableHead>
        <Th>{tSchools('school')}</Th>
        <Th>{t('contact')}</Th>
        <Th>{t('size')}</Th>
        <Th>{t('message')}</Th>
        <Th>{t('receivedOn')}</Th>
        <Th>{tFields('status')}</Th>
      </TableHead>
      <TableBody>
        {requests.map((request) => (
          <Tr key={request.requestId}>
            <Td className={cn(CELL, 'min-w-32 font-medium text-foreground')}>
              <bdi>{request.schoolName}</bdi>
            </Td>
            <Td className={cn(CELL, 'min-w-48')}>
              <RequestContact request={request} />
            </Td>
            <Td className={cn(CELL, 'min-w-28')}>
              <SchoolSize studentsCount={request.studentsCount} />
            </Td>
            <Td className={cn(CELL, 'min-w-64 max-w-md')}>
              {request.message ? (
                <LongText text={request.message} about={request.schoolName} />
              ) : (
                '—'
              )}
            </Td>
            <Td className={cn(CELL, 'whitespace-nowrap tabular-nums')}>
              {dayOf(request.receivedAt)}
            </Td>
            <Td className="py-2 align-top">
              <StatusField request={request} />
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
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
    <Select
      value={request.status}
      aria-label={tCommon('labelled', { label: tFields('status'), value: request.schoolName })}
      disabled={change.isPending}
      onChange={({ target }) => isDemoStatus(target.value) && change.mutate(target.value)}
      boxClassName="w-40"
    >
      {DEMO_STATUSES.map((status) => (
        <option key={status} value={status}>
          {t(`states.${status}`)}
        </option>
      ))}
    </Select>
  );
}
