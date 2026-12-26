import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ConfirmDialog, Fab, StatusChip, haptic } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  SECURITY_INCIDENTS_KEY,
  deleteSecurityIncident,
  resolveSecurityIncident,
  useSecurityIncidents,
  type SecurityIncident,
} from '@/lib/api/security';
import { listOf } from '@/lib/i18n/punctuation';
import { IncidentSheet } from './incident-sheet';
import { useShownMoment } from './moment-fields';
import { RegisterCard } from './register-card';

export function IncidentsTab() {
  const { t } = useTranslation();
  const list = useSecurityIncidents();
  const [isReporting, setReporting] = useState(false);
  const [resolving, setResolving] = useState<SecurityIncident | null>(null);
  const [removing, setRemoving] = useState<SecurityIncident | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('security.incidentCount', { count })}
        searchLabel={t('security.searchIncident')}
        empty={{
          icon: 'shield-outline',
          title: t('security.noIncident'),
          description: t('security.reportFirst'),
        }}
        loadError={t('security.incidentsNotLoaded')}
        renderItem={(incident) => (
          <IncidentCard
            incident={incident}
            onResolve={() => setResolving(incident)}
            onRemove={() => setRemoving(incident)}
          />
        )}
      />
      <Fab label={t('security.report')} extended onPress={() => setReporting(true)} />
      {isReporting ? <IncidentSheet onClose={() => setReporting(false)} /> : null}
      {resolving ? (
        <ResolveQuestion incident={resolving} onClose={() => setResolving(null)} />
      ) : null}
      {removing ? <RemoveQuestion incident={removing} onClose={() => setRemoving(null)} /> : null}
    </View>
  );
}

interface QuestionProps {
  incident: SecurityIncident;
  onClose: () => void;
}

function ResolveQuestion({ incident, onClose }: QuestionProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const resolving = useMutation({
    mutationFn: () => resolveSecurityIncident(incident.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SECURITY_INCIDENTS_KEY });
      haptic('selection');
      onClose();
    },
  });
  return (
    <ConfirmDialog
      visible
      title={t('security.resolveQuestion')}
      message={
        resolving.error
          ? t('security.stillOpen', { reason: resolving.error.message })
          : t(`security.types.${incident.type}`)
      }
      confirmLabel={t('security.markResolved')}
      loading={resolving.isPending}
      onConfirm={() => resolving.mutate()}
      onCancel={onClose}
    />
  );
}

function RemoveQuestion({ incident, onClose }: QuestionProps) {
  const { t } = useTranslation();
  const shown = useShownMoment();
  const lost = t('security.incidentLost', { moment: shown(incident.occurredAt) });
  return (
    <DeleteDialog
      title={t('security.removeIncident', { type: t(`security.types.${incident.type}`) })}
      consequence={incident.status === 'OPEN' ? `${lost} ${t('security.resolveInstead')}` : lost}
      remove={() => deleteSecurityIncident(incident.id)}
      refresh={[SECURITY_INCIDENTS_KEY]}
      onClose={onClose}
    />
  );
}

interface IncidentCardProps {
  incident: SecurityIncident;
  onResolve: () => void;
  onRemove: () => void;
}

function IncidentCard({ incident, onResolve, onRemove }: IncidentCardProps) {
  const { t } = useTranslation();
  const shown = useShownMoment();
  const { severity, status, location } = incident;
  const type = t(`security.types.${incident.type}`);
  const moment = shown(incident.occurredAt);
  return (
    <RegisterCard
      title={type}
      chips={
        <>
          <StatusChip
            domain="security"
            value={severity}
            label={t('common.labelled', {
              label: t('security.severity'),
              value: t(`security.severities.${severity}`),
            })}
          />
          <StatusChip domain="incident" value={status} label={t(`security.status.${status}`)} />
        </>
      }
      details={[moment, location].filter(Boolean).join(' · ')}
      text={incident.description}
      about={listOf([type, moment])}
      onResolve={status === 'OPEN' ? onResolve : undefined}
      onRemove={onRemove}
    />
  );
}
