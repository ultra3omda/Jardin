import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button, ConfirmDialog, Fab, FormField, FormSheet, Picker, colors, radius } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  INCIDENT_TYPE_LABELS,
  INCIDENT_TYPE_OPTIONS,
  SECURITY_INCIDENTS_KEY,
  SEVERITY_COLOR,
  SEVERITY_LABELS,
  SEVERITY_OPTIONS,
  createSecurityIncident,
  deleteSecurityIncident,
  resolveSecurityIncident,
  useSecurityIncidents,
  type SecurityIncident,
  type SecurityIncidentType,
  type SecuritySeverity,
} from '@/lib/api/security';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const today = () => new Date().toISOString().slice(0, 10);
const fmt = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR');
};

export function IncidentsTab() {
  const qc = useQueryClient();
  const list = useSecurityIncidents();
  const [open, setOpen] = useState(false);
  const [toResolve, setToResolve] = useState<SecurityIncident | null>(null);
  const [toDelete, setToDelete] = useState<SecurityIncident | null>(null);

  const [type, setType] = useState<SecurityIncidentType>('INTRUSION');
  const [severity, setSeverity] = useState<SecuritySeverity>('MEDIUM');
  const [location, setLocation] = useState('');
  const [occurredAt, setOccurredAt] = useState(today());
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const createM = useMutation({
    mutationFn: () =>
      createSecurityIncident({
        type,
        severity,
        location: location.trim() || undefined,
        occurredAt: new Date(occurredAt).toISOString(),
        description: description.trim(),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SECURITY_INCIDENTS_KEY });
      setOpen(false);
      setLocation('');
      setOccurredAt(today());
      setDescription('');
      setErrors({});
    },
  });
  const resolveM = useMutation({
    mutationFn: (id: string) => resolveSecurityIncident(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SECURITY_INCIDENTS_KEY });
      setToResolve(null);
    },
  });

  function submit() {
    const e: Record<string, string> = {};
    if (!DATE_RE.test(occurredAt)) e.occurredAt = 'Format AAAA-MM-JJ';
    if (!description.trim()) e.description = 'Description requise';
    setErrors(e);
    if (Object.keys(e).length) return;
    createM.mutate();
  }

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

      <FormSheet
        visible={open}
        title="Nouvel incident"
        onClose={() => setOpen(false)}
        footer={
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Button label="Annuler" variant="secondary" onPress={() => setOpen(false)} /></View>
            <View style={{ flex: 1 }}><Button label="Signaler" onPress={submit} loading={createM.isPending} /></View>
          </View>
        }
      >
        <Picker label="Type" required value={type} onChange={(v) => setType(v as SecurityIncidentType)} options={INCIDENT_TYPE_OPTIONS} />
        <Picker label="Gravité" required value={severity} onChange={(v) => setSeverity(v as SecuritySeverity)} options={SEVERITY_OPTIONS} />
        <FormField label="Lieu" value={location} onChangeText={setLocation} placeholder="Cour, entrée…" />
        <FormField label="Date" required value={occurredAt} onChangeText={setOccurredAt} error={errors.occurredAt} placeholder="AAAA-MM-JJ" autoCapitalize="none" keyboardType="numbers-and-punctuation" />
        <FormField label="Description" required value={description} onChangeText={setDescription} error={errors.description} placeholder="Ce qui s'est passé…" />
        {createM.error ? <Text style={{ fontSize: 13, color: colors.status.danger500 }}>Erreur : {(createM.error as Error).message}</Text> : null}
      </FormSheet>

      <ConfirmDialog visible={!!toResolve} title="Marquer comme résolu ?" message={toResolve ? INCIDENT_TYPE_LABELS[toResolve.type] : ''} confirmLabel="Résoudre" loading={resolveM.isPending} onConfirm={() => toResolve && resolveM.mutate(toResolve.id)} onCancel={() => setToResolve(null)} />
      {toDelete ? (
        <DeleteDialog
          title={`Supprimer l'incident « ${INCIDENT_TYPE_LABELS[toDelete.type]} » ?`}
          consequence={`L'incident du ${fmt(toDelete.occurredAt)} disparaîtra du registre de sécurité.${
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
        {fmt(incident.occurredAt)}{incident.location ? ` · ${incident.location}` : ''} · {incident.status === 'RESOLVED' ? 'Résolu' : 'Ouvert'}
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
