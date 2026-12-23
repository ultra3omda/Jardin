import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ConfirmDialog, Fab, colors, radius } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  INCIDENT_TYPE_LABELS,
  SECURITY_INCIDENTS_KEY,
  SEVERITY_COLOR,
  SEVERITY_LABELS,
  deleteSecurityIncident,
  resolveSecurityIncident,
  useSecurityIncidents,
  type SecurityIncident,
} from '@/lib/api/security';
import { IncidentSheet } from './incident-sheet';
import { useShownMoment } from './moment-fields';

export function IncidentsTab() {
  const qc = useQueryClient();
  const list = useSecurityIncidents();
  const shown = useShownMoment();
  const [open, setOpen] = useState(false);
  const [toResolve, setToResolve] = useState<SecurityIncident | null>(null);
  const [toDelete, setToDelete] = useState<SecurityIncident | null>(null);

  const resolveM = useMutation({
    mutationFn: (id: string) => resolveSecurityIncident(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SECURITY_INCIDENTS_KEY });
      setToResolve(null);
    },
  });

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={['incident', 'incidents']}
        searchLabel="Rechercher un incident"
        empty={{ icon: 'shield-outline', title: 'Aucun incident', description: 'Signalez-en un avec +.' }}
        loadError="Impossible de charger les incidents."
        renderItem={(incident) => (
          <IncidentCard
            incident={incident}
            onResolve={() => setToResolve(incident)}
            onRemove={() => setToDelete(incident)}
          />
        )}
      />

      <Fab label="Signaler" extended onPress={() => setOpen(true)} />

      {open ? <IncidentSheet onClose={() => setOpen(false)} /> : null}

      {toResolve ? (
        <ConfirmDialog
          visible
          title="Marquer comme résolu ?"
          message={
            resolveM.error
              ? `L'incident reste ouvert. ${resolveM.error.message}`
              : INCIDENT_TYPE_LABELS[toResolve.type]
          }
          confirmLabel="Résoudre"
          loading={resolveM.isPending}
          onConfirm={() => resolveM.mutate(toResolve.id)}
          onCancel={() => {
            resolveM.reset();
            setToResolve(null);
          }}
        />
      ) : null}
      {toDelete ? (
        <DeleteDialog
          title={`Supprimer l'incident « ${INCIDENT_TYPE_LABELS[toDelete.type]} » ?`}
          consequence={`L'incident du ${shown(toDelete.occurredAt)} disparaîtra du registre de sécurité.${
            toDelete.status === 'OPEN' ? " S'il est traité, marquez-le plutôt comme résolu." : ''
          }`}
          remove={() => deleteSecurityIncident(toDelete.id)}
          refresh={[SECURITY_INCIDENTS_KEY]}
          onClose={() => setToDelete(null)}
        />
      ) : null}
    </View>
  );
}

function IncidentCard({
  incident,
  onResolve,
  onRemove,
}: {
  incident: SecurityIncident;
  onResolve: () => void;
  onRemove: () => void;
}) {
  const shown = useShownMoment();
  const type = INCIDENT_TYPE_LABELS[incident.type];
  return (
    <View style={{ backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.paper[100], padding: 14, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{type}</Text>
        <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: SEVERITY_COLOR[incident.severity] + '22' }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: SEVERITY_COLOR[incident.severity] }}>
            {SEVERITY_LABELS[incident.severity]}
          </Text>
        </View>
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
        {shown(incident.occurredAt)}{incident.location ? ` · ${incident.location}` : ''} · {incident.status === 'RESOLVED' ? 'Résolu' : 'Ouvert'}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 6 }}>{incident.description}</Text>
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
        {incident.status === 'OPEN' ? (
          <Pressable onPress={onResolve} accessibilityRole="button" accessibilityLabel={`Marquer résolu l'incident ${type}`} hitSlop={6}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: '#16a34a' }}>Marquer résolu</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Supprimer l'incident ${type}`} hitSlop={6}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.status.danger500 }}>Supprimer</Text>
        </Pressable>
      </View>
    </View>
  );
}
