'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useToast } from '@/lib/ui/use-toast';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { Button } from '@/components/ui/button';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { SearchableList } from '@/components/crud/searchable-list';
import { SecurityIncidentForm } from '@/components/crud/security-incident-form';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import {
  listSecurityIncidents,
  createSecurityIncident,
  updateSecurityIncident,
  resolveSecurityIncident,
  deleteSecurityIncident,
  type SecurityIncident,
} from '@/lib/api/security';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { SecurityIncidentValues } from '@/lib/validation/security.schemas';

const INCIDENTS_KEY = ['security-incidents', 'list'] as const;

function toFormValues(i: SecurityIncident, clock: SchoolClock): Partial<SecurityIncidentValues> {
  return {
    type: i.type,
    severity: i.severity,
    location: i.location ?? '',
    occurredAt: clock.toField(i.occurredAt),
    description: i.description,
  };
}

export function IncidentsSection() {
  const t = useTranslations('security');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { moment, list: listed } = useFormats();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const clock = useSchoolClock();

  const list = usePagedList(INCIDENTS_KEY, listSecurityIncidents);
  const incidents = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SecurityIncident | null>(null);
  const [deleting, setDeleting] = useState<SecurityIncident | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: INCIDENTS_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: SecurityIncidentValues) =>
      createSecurityIncident(requireToken(accessToken), {
        ...values,
        occurredAt: clock.toInstant(values.occurredAt),
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('incidentReported'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({
      incident,
      values,
    }: {
      incident: SecurityIncident;
      values: SecurityIncidentValues;
    }) =>
      updateSecurityIncident(
        requireToken(accessToken),
        incident.id,
        onlyChanged(
          { ...values, occurredAt: clock.toInstant(values.occurredAt, incident.occurredAt) },
          changedFields(toFormValues(incident, clock), values),
        ),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('incidentSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const resolveMut = useMutation({
    mutationFn: (id: string) => resolveSecurityIncident(requireToken(accessToken), id),
    onSuccess: () => {
      invalidate();
      toast.success(t('incidentResolved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const about = ({ type, occurredAt }: SecurityIncident) =>
    listed([t(`types.${type}`), moment(occurredAt)]);

  return (
    <>
      <SearchableList
        title={t('incidentsTitle')}
        description={t('incidentsIntro')}
        action={<Button onClick={() => setCreateOpen(true)}>{t('reportIncident')}</Button>}
        list={list}
        counted={(count) => t('incidentCount', { count })}
        searchLabel={t('searchIncident')}
        errorMessage={t('incidentsNotLoaded')}
        emptyTitle={t('noIncident')}
        emptyDescription={t('noIncidentText')}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={{ label: t('reportIncident'), onClick: () => setCreateOpen(true) }}
        skeletonCols={6}
      >
        <Table label={t('incidentsTitle')}>
          <TableHead>
            <Th>{tField('date')}</Th>
            <Th>{tField('type')}</Th>
            <Th>{t('severity')}</Th>
            <Th>{tField('place')}</Th>
            <Th>{tField('status')}</Th>
            <Th isActions>{tCommon('actions')}</Th>
          </TableHead>
          <TableBody>
            {incidents.map((inc) => (
              <Tr key={inc.id}>
                <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
                  {moment(inc.occurredAt)}
                </Td>
                <Td className="font-medium">{t(`types.${inc.type}`)}</Td>
                <Td>
                  <StatusChip domain="security" value={inc.severity}>
                    {t(`severities.${inc.severity}`)}
                  </StatusChip>
                </Td>
                <Td className="text-muted-foreground">{inc.location ?? '—'}</Td>
                <Td>
                  <StatusChip domain="incident" value={inc.status}>
                    {t(`status.${inc.status}`)}
                  </StatusChip>
                </Td>
                <Td>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={tCommon('labelled', {
                        label: tCommon('edit'),
                        value: about(inc),
                      })}
                      onClick={() => setEditing(inc)}
                    >
                      {tCommon('edit')}
                    </Button>
                    {inc.status === 'OPEN' && (
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={tCommon('labelled', {
                          label: t('resolve'),
                          value: about(inc),
                        })}
                        onClick={() => resolveMut.mutate(inc.id)}
                        disabled={resolveMut.isPending}
                      >
                        {t('resolve')}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={tCommon('labelled', {
                        label: tCommon('delete'),
                        value: about(inc),
                      })}
                      onClick={() => setDeleting(inc)}
                    >
                      {tCommon('delete')}
                    </Button>
                  </div>
                </Td>
              </Tr>
            ))}
          </TableBody>
        </Table>
      </SearchableList>

      <CrudModal
        open={createOpen}
        title={t('reportIncident')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        <SecurityIncidentForm
          submitLabel={t('report')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={t('editIncident')}
        onClose={() => setEditing(null)}
        isBusy={editMut.isPending}
      >
        {editing && (
          <SecurityIncidentForm
            key={editing.id}
            defaultValues={toFormValues(editing, clock)}
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ incident: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(inc) => t('removeIncidentQuestion', { type: t(`types.${inc.type}`) })}
        consequence={(inc) => {
          const lost = t('incidentLost', { moment: moment(inc.occurredAt) });
          return inc.status === 'OPEN' ? `${lost} ${t('resolveInstead')}` : lost;
        }}
        remove={(token, inc) => deleteSecurityIncident(token, inc.id)}
        done={t('incidentRemoved')}
        refresh={[INCIDENTS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
