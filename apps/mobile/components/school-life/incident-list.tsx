import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, StatusChip, Text, haptic } from '@klasso/ui-mobile';
import { CARD_ACTIONS_ROW, CardAction } from '@/components/ui/card-actions';
import { Written } from '@/components/ui/written';
import {
  DISCIPLINE_KEY,
  deleteIncident,
  resolveIncident,
  useIncidents,
  type DisciplineIncident,
} from '@/lib/api/discipline';
import { formatDay, formatLongDay } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { ConfirmedAction } from './confirmed-action';
import { PagedCards } from './paged-cards';

interface Asked {
  action: 'resolve' | 'delete';
  incident: DisciplineIncident;
}

/** The incidents of the school, the last ones first. */
export function IncidentList({ canChange }: { canChange: boolean }) {
  const { t } = useTranslation();
  const list = useIncidents();
  const [asked, setAsked] = useState<Asked | null>(null);

  function ask(question: Asked) {
    // The hand is warned before the question that removes.
    if (question.action === 'delete') haptic('warning');
    setAsked(question);
  }

  return (
    <View>
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure={t('discipline.notLoaded')}
        empty={{
          icon: 'alert',
          title: t('discipline.none'),
          description: t('discipline.noneText'),
        }}
        nextLabel={t('discipline.earlier')}
      >
        {(incident) => (
          <IncidentCard
            incident={incident}
            onAsk={canChange ? (action) => ask({ action, incident }) : undefined}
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
  const { t } = useTranslation();
  const { studentName, type, occurredAt, description, sanction, status } = incident;
  const about = listOf([studentName, formatDay(occurredAt)]);
  const resolve = t('discipline.resolve');
  const remove = t('common.delete');
  return (
    <Card style={{ marginBottom: 12 }}>
      <Text variant="cardTitle">{studentName}</Text>
      <Text variant="hint" tone="muted">
        {formatDay(occurredAt)}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        <StatusChip domain="discipline" value={type} label={t(`discipline.severity.${type}`)} />
        <StatusChip domain="incident" value={status} label={t(`discipline.status.${status}`)} />
      </View>
      <Written variant="hint" style={{ marginTop: 8 }}>
        {description}
      </Written>
      {sanction ? (
        <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
          {t('common.labelled', { label: t('discipline.sanction'), value: sanction })}
        </Text>
      ) : null}
      {onAsk ? (
        <View style={CARD_ACTIONS_ROW}>
          {status === 'OPEN' ? (
            <CardAction
              label={resolve}
              name={t('common.labelled', { label: resolve, value: about })}
              onPress={() => onAsk('resolve')}
            />
          ) : null}
          <CardAction
            label={remove}
            name={t('common.labelled', { label: remove, value: about })}
            tone="negative"
            onPress={() => onAsk('delete')}
          />
        </View>
      ) : null}
    </Card>
  );
}

/** Asks before an incident is closed or removed: neither can be undone. */
function IncidentQuestion({ action, incident, onClose }: Asked & { onClose: () => void }) {
  const { t } = useTranslation();
  const { id, studentName, occurredAt } = incident;
  const about = listOf([studentName, formatLongDay(occurredAt)]);
  return action === 'resolve' ? (
    <ConfirmedAction
      title={t('discipline.resolveQuestion')}
      message={t('discipline.resolveText', { about })}
      confirmLabel={t('discipline.resolve')}
      act={() => resolveIncident(id)}
      outdates={DISCIPLINE_KEY}
      notDone={t('discipline.stillOpen')}
      onClose={onClose}
    />
  ) : (
    <ConfirmedAction
      title={t('discipline.removeQuestion')}
      message={t('discipline.removeText', { about })}
      confirmLabel={t('common.delete')}
      destructive
      act={() => deleteIncident(id)}
      outdates={DISCIPLINE_KEY}
      notDone={t('discipline.notRemoved')}
      onClose={onClose}
    />
  );
}
