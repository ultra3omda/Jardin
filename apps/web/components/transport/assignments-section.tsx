'use client';

import { whose } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useResource } from '@/lib/hooks/use-resource';
import { useToast } from '@/lib/ui/use-toast';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { Button } from '@/components/ui/button';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { SearchableList } from '@/components/crud/searchable-list';
import { TransportAssignmentForm } from '@/components/crud/transport-assignment-form';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import {
  listTransportAssignments,
  createTransportAssignment,
  deleteTransportAssignment,
  listBusRoutes,
  type TransportAssignment,
} from '@/lib/api/transport';
import type { TransportAssignmentValues } from '@/lib/validation/transport.schemas';

const ASSIGNMENTS_KEY = ['transport-assignments', 'list'] as const;
const ROUTES_KEY = ['bus-routes', 'list'] as const;

export function AssignmentsSection({ canManage }: { canManage: boolean }) {
  const t = useSchoolTexts('transport');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(ASSIGNMENTS_KEY, listTransportAssignments);
  // The form lets the lines and their stops be chosen; only those who manage them open it.
  const lines = useResource(ROUTES_KEY, listBusRoutes, { enabled: canManage });
  const assignments = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<TransportAssignment | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY });
    // The lines show how many pupils they carry.
    void queryClient.invalidateQueries({ queryKey: ROUTES_KEY });
  };
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: TransportAssignmentValues) =>
      createTransportAssignment(requireToken(accessToken), {
        studentId: values.studentId,
        routeId: values.routeId,
        stopId: values.stopId || undefined,
        direction: values.direction,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('assigned'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title={t('assignments')}
        description={t('assignmentsIntro')}
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>{t('assignOne')}</Button>
          ) : undefined
        }
        list={list}
        counted={(count) => t('assignmentCount', { count })}
        searchLabel={canManage ? tField('searchStudent') : undefined}
        errorMessage={t('assignmentsNotLoaded')}
        emptyIllustration="transport-arret"
        emptyTitle={t('noAssignment')}
        emptyDescription={t('noAssignmentText')}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={
          canManage ? { label: t('assignOne'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={4}
      >
        <Table label={t('assignments')}>
          <TableHead>
            <Th>{tField('student')}</Th>
            <Th>{t('line')}</Th>
            <Th>{t('stop')}</Th>
            <Th>{t('journey')}</Th>
            {canManage && <Th isActions>{tCommon('actions')}</Th>}
          </TableHead>
          <TableBody>
            {assignments.map((a) => (
              <Tr key={a.id}>
                <Td className="whitespace-nowrap font-medium">{a.studentName}</Td>
                <Td>{a.routeName}</Td>
                <Td className="text-muted-foreground">{a.stopName ?? '—'}</Td>
                {/* A kind of journey, not a state: its words, in ink. */}
                <Td>{t(`journeys.${a.direction}`)}</Td>
                {canManage && (
                  <Td>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={tCommon('labelled', {
                        label: tCommon('delete'),
                        value: a.studentName,
                      })}
                      onClick={() => setDeleting(a)}
                    >
                      {tCommon('delete')}
                    </Button>
                  </Td>
                )}
              </Tr>
            ))}
          </TableBody>
        </Table>
      </SearchableList>

      <CrudModal
        open={createOpen}
        title={t('assignOne')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        {lines.isError && <ErrorRetry message={t('linesNotLoaded')} onRetry={lines.refetch} />}
        {lines.isLoading && <TableSkeleton rows={4} cols={1} />}
        {lines.data && (
          <TransportAssignmentForm
            routes={lines.data.items}
            submitLabel={t('assign')}
            pending={createMut.isPending}
            onSubmit={(values) => createMut.mutate(values)}
            onCancel={() => setCreateOpen(false)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(a) => t('removeAssignmentQuestion', whose(a.studentName))}
        consequence={(a) =>
          t('assignmentLost', {
            name: a.studentName,
            line: a.routeName,
            journey: t(`journeys.${a.direction}`),
          })
        }
        remove={(token, a) => deleteTransportAssignment(token, a.id)}
        done={t('assignmentRemoved')}
        refresh={[ASSIGNMENTS_KEY, ROUTES_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
