import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, colors, radius } from '@klasso/ui-mobile';
import {
  DISCIPLINE_KEY,
  SEVERITIES,
  deleteIncident,
  resolveIncident,
  useIncidents,
  type DisciplineIncident,
} from '@/lib/api/discipline';
import { formatDay, formatLongDay } from '@/lib/api/school-day';
import { ConfirmedAction } from './confirmed-action';
import { PagedCards } from './paged-cards';
import { StatusChip } from './status-chip';

interface Asked {
  action: 'resolve' | 'delete';
  incident: DisciplineIncident;
}

/** The incidents of the school, the last ones first. */
export function IncidentList({ canChange }: { canChange: boolean }) {
  const list = useIncidents();
  const [asked, setAsked] = useState<Asked | null>(null);

  return (
    <View>
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure="Impossible de charger les incidents."
        empty={{
          icon: 'warning-outline',
          title: 'Aucun incident',
          description: "Rien n'a été signalé.",
        }}
        nextLabel="Voir les incidents précédents"
      >
        {(incident) => (
          <IncidentCard
            incident={incident}
            onAsk={canChange ? (action) => setAsked({ action, incident }) : undefined}
          />
        )}
      </PagedCards>
      {asked ? <IncidentQuestion {...asked} onClose={() => setAsked(null)} /> : null}
    </View>
  );
}

interface IncidentCardProps {
  incident: DisciplineIncident;
  /** Left out for those who only read. */
  onAsk?: (action: Asked['action']) => void;
}

function IncidentCard({ incident, onAsk }: IncidentCardProps) {
  const { studentName, type, occurredAt, description, sanction, status } = incident;
  const about = `${studentName}, ${formatDay(occurredAt)}`;
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
          {studentName}
        </Text>
        <StatusChip {...SEVERITIES[type]} />
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
        {formatDay(occurredAt)} · {status === 'RESOLVED' ? 'Résolu' : 'En cours'}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], lineHeight: 19, marginTop: 6 }}>
        {description}
      </Text>
      {sanction ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
          Sanction : {sanction}
        </Text>
      ) : null}
      {onAsk ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          {status === 'OPEN' ? (
            <Button
              label="Résoudre"
              accessibilityLabel={`Résoudre : ${about}`}
              variant="secondary"
              onPress={() => onAsk('resolve')}
            />
          ) : null}
          <Button
            label="Supprimer"
            accessibilityLabel={`Supprimer : ${about}`}
            variant="ghost"
            onPress={() => onAsk('delete')}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Asks before an incident is closed or removed: neither can be undone. */
function IncidentQuestion({ action, incident, onClose }: Asked & { onClose: () => void }) {
  const { id, studentName, occurredAt } = incident;
  const about = `${studentName}, ${formatLongDay(occurredAt)}`;
  return action === 'resolve' ? (
    <ConfirmedAction
      title="Marquer cet incident comme résolu ?"
      message={`${about}. Un incident résolu ne peut pas être rouvert.`}
      confirmLabel="Résoudre"
      act={() => resolveIncident(id)}
      outdates={DISCIPLINE_KEY}
      notDone="L'incident est toujours en cours."
      onClose={onClose}
    />
  ) : (
    <ConfirmedAction
      title="Supprimer cet incident ?"
      message={`${about} : il disparaît aussi pour ses parents.`}
      confirmLabel="Supprimer"
      destructive
      act={() => deleteIncident(id)}
      outdates={DISCIPLINE_KEY}
      notDone="L'incident n'est pas supprimé."
      onClose={onClose}
    />
  );
}
