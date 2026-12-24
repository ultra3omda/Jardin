'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { ResourceListPage } from '@/components/crud/resource-list-page';
import { SELECT_CLASS } from '@/components/ui/field-styles';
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
import { useToast } from '@/lib/ui/use-toast';
import { cn } from '@/lib/utils';

const ADMIN_DEMO_KEY = ['admin', 'demo'] as const;
const ADMIN_OVERVIEW_KEY = ['admin', 'overview'] as const;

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
      skeletonCols={5}
    >
      <RequestsTable requests={requests} />
    </ResourceListPage>
  );
}

function RequestsTable({ requests }: { requests: DemoRequestAdmin[] }) {
  const t = useTranslations('platform.demo');
  const tSchools = useTranslations('schools');
  const tFields = useTranslations('fields');
  const { dayOf, number } = useFormats();
  return (
    <div className="relative overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm" aria-label={t('title')}>
        <thead>
          <tr className="border-b bg-slate-50 text-xs font-semibold text-navy-700">
            <Th>{tSchools('school')}</Th>
            <Th>{t('contact')}</Th>
            <Th>{t('size')}</Th>
            <Th>{t('receivedOn')}</Th>
            <Th>{tFields('status')}</Th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request.requestId} className="border-b last:border-0">
              <td className="min-w-48 px-4 py-3 font-medium text-navy-900">
                <bdi>{request.schoolName}</bdi>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                <bdi>{request.email}</bdi>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {request.studentsCount === null ? '—' : number(request.studentsCount)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                {dayOf(request.receivedAt)}
              </td>
              <td className="px-4 py-3">
                <StatusField request={request} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Th({ children }: { children: string }) {
  return (
    <th scope="col" className="px-4 py-3 text-start">
      {children}
    </th>
  );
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
