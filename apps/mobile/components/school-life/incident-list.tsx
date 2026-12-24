import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import {
  DISCIPLINE_KEY,
  SEVERITY_COLORS,
  deleteIncident,
  resolveIncident,
  useIncidents,
  type DisciplineIncident,
} from '@/lib/api/discipline';
import { formatDay, formatLongDay } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { ConfirmedAction } from './confirmed-action';
import { PagedCards } from './paged-cards';
import { StatusChip } from './status-chip';

interface Asked {
  action: 'resolve' | 'delete';
  incident: DisciplineIncident;
}

/** The incidents of the school, the last ones first. */
export function IncidentList({ canChange }: { canChange: boolean }) {
  const { t } = useTranslation();
  const list = useIncidents();
  const [asked, setAsked] = useState<Asked | null>(null);

  return (
    <View>
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure={t('discipline.notLoaded')}
        empty={{
          icon: 'warning-outline',
          title: t('discipline.none'),
          description: t('discipline.noneText'),
        }}
        nextLabel={t('discipline.earlier')}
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
  const { t } = useTranslation();
  const { studentName, type, occurredAt, description, sanction, status } = incident;
  const about = listOf([studentName, formatDay(occurredAt)]);
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
          {studentName}
        </Text>
        <StatusChip label={t(`discipline.severity.${type}`)} color={SEVERITY_COLORS[type]} />
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
        {formatDay(occurredAt)} · {t(`discipline.status.${status}`)}
      </Text>
      <WrittenText style={{ fontSize: 13, color: colors.ink[700], lineHeight: 19, marginTop: 6 }}>
        {description}
      </WrittenText>
      {sanction ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
          {t('common.labelled', { label: t('discipline.sanction'), value: sanction })}
        </Text>
      ) : null}
      {onAsk ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          {status === 'OPEN' ? (
            <Button
              label={t('discipline.resolve')}
              accessibilityLabel={t('common.labelled', {
                label: t('discipline.resolve'),
                value: about,
              })}
              variant="secondary"
              onPress={() => onAsk('resolve')}
            />
          ) : null}
          <Button
            label={t('common.delete')}
            accessibilityLabel={t('common.labelled', { label: t('common.delete'), value: about })}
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
