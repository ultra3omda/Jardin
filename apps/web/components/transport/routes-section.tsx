'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { useResource } from '@/lib/hooks/use-resource';
import { useToast } from '@/lib/ui/use-toast';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { Button } from '@/components/ui/button';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { BusRouteForm } from '@/components/crud/bus-route-form';
import { AddStopDialog } from '@/components/transport/add-stop-dialog';
import {
  listBusRoutes,
  createBusRoute,
  updateBusRoute,
  deleteBusRoute,
  removeBusStop,
  ROUTES_KEY,
  type BusRoute,
  type BusStop,
  type RouteStatus,
} from '@/lib/api/transport';
import type { BusRouteValues } from '@/lib/validation/transport.schemas';

/** The pupils and their stops, on the other tab. */
const ASSIGNMENTS_KEY = ['transport-assignments', 'list'] as const;

const STATUS_COLOURS: Record<RouteStatus, string> = {
  ACTIVE: 'bg-green-100 text-green-800',
  INACTIVE: 'bg-slate-100 text-slate-600',
};

function toFormValues(route: BusRoute): Partial<BusRouteValues> {
  return {
    name: route.name,
    driverName: route.driverName ?? '',
    driverPhone: route.driverPhone ?? '',
    vehiclePlate: route.vehiclePlate ?? '',
    departureTime: route.departureTime,
    returnTime: route.returnTime ?? '',
    status: route.status,
    capacity: route.capacity ?? undefined,
  };
}

export function RoutesSection({ canManage }: { canManage: boolean }) {
  const t = useSchoolTexts('transport');
  const tCommon = useTranslations('common');
  const tStudents = useSchoolTexts('students');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading, isError, refetch } = useResource(ROUTES_KEY, listBusRoutes);
  const routes = data?.items ?? [];

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<BusRoute | null>(null);
  const [deleting, setDeleting] = useState<BusRoute | null>(null);
  const [removingStop, setRemovingStop] = useState<{ route: BusRoute; stop: BusStop } | null>(null);
  const [addStopFor, setAddStopFor] = useState<BusRoute | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ROUTES_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: BusRouteValues) =>
      createBusRoute(requireToken(accessToken), {
        ...values,
        returnTime: values.returnTime || undefined,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('lineCreated'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ route, values }: { route: BusRoute; values: BusRouteValues }) =>
      updateBusRoute(
        requireToken(accessToken),
        route.id,
        onlyChanged(
          {
            ...values,
            returnTime: values.returnTime || null,
            capacity: values.capacity ?? null,
          },
          changedFields(toFormValues(route), values),
        ),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('lineSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <ResourceListPage
        title={t('linesTitle')}
        description={t('linesIntro')}
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>{t('newLine')}</Button>
          ) : undefined
        }
        isLoading={isLoading}
        isError={isError}
        isEmpty={routes.length === 0}
        onRetry={refetch}
        errorMessage={t('linesNotLoaded')}
        emptyIllustration="transport-arret"
        emptyTitle={t('noLine')}
        emptyDescription={t('noLineText')}
        emptyAction={
          canManage ? { label: t('newLine'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={3}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {routes.map((route) => {
            const named = (label: string) => tCommon('labelled', { label, value: route.name });
            return (
              <div key={route.id} className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-navy-900">{route.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {tStudents('count', { count: route.assignmentCount })}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOURS[route.status]}`}
                  >
                    {t(`status.${route.status}`)}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">{t('driver')}</p>
                    <p className="font-medium">{route.driverName ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('plate')}</p>
                    <p className="font-mono">
                      <bdi>{route.vehiclePlate ?? '—'}</bdi>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('departure')}</p>
                    <p>{route.departureTime}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('return')}</p>
                    <p>{route.returnTime ?? '—'}</p>
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-xs text-muted-foreground">{t('stops')}</p>
                  <div className="flex flex-wrap gap-1">
                    {route.stops.length === 0 && (
                      <span className="text-xs text-muted-foreground">{t('noStop')}</span>
                    )}
                    {route.stops.map((stop) => (
                      <span
                        key={stop.id}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                      >
                        {stop.pickupTime
                          ? t('stopAt', { name: stop.name, time: stop.pickupTime })
                          : stop.name}
                        {canManage && (
                          <button
                            type="button"
                            aria-label={tCommon('labelled', {
                              label: tCommon('delete'),
                              value: stop.name,
                            })}
                            className="ms-0.5 text-slate-400 hover:text-red-600"
                            onClick={() => setRemovingStop({ route, stop })}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
                {canManage && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={named(t('addStop'))}
                      onClick={() => setAddStopFor(route)}
                    >
                      {t('addStop')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={named(tCommon('edit'))}
                      onClick={() => setEditing(route)}
                    >
                      {tCommon('edit')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={named(tCommon('delete'))}
                      onClick={() => setDeleting(route)}
                    >
                      {tCommon('delete')}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ResourceListPage>

      <CrudModal
        open={createOpen}
        title={t('newLine')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        <BusRouteForm
          submitLabel={tCommon('create')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && tCommon('editNamed', { name: editing.name })}
        onClose={() => setEditing(null)}
        isBusy={editMut.isPending}
      >
        {editing && (
          <BusRouteForm
            key={editing.id}
            defaultValues={toFormValues(editing)}
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ route: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(route) => tCommon('deleteNamed', { name: route.name })}
        consequence={({ assignmentCount: count }) =>
          count === 0 ? t('emptyLineLost') : t('seatsLost', { count })
        }
        remove={(token, route) => deleteBusRoute(token, route.id)}
        done={t('lineRemoved')}
        refresh={[ROUTES_KEY, ASSIGNMENTS_KEY]}
        onClose={() => setDeleting(null)}
      />

      <DeleteDialog
        item={removingStop}
        title={({ stop }) => t('removeStopQuestion', { name: stop.name })}
        consequence={({ route }) => t('stopLost', { line: route.name })}
        remove={(token, { route, stop }) => removeBusStop(token, route.id, stop.id)}
        done={t('stopRemoved')}
        refresh={[ROUTES_KEY, ASSIGNMENTS_KEY]}
        onClose={() => setRemovingStop(null)}
      />

      {addStopFor && <AddStopDialog route={addStopFor} onClose={() => setAddStopFor(null)} />}
    </>
  );
}
