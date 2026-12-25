import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { EntryCard } from '@/components/ui/entry-card';
import { WrittenText } from '@/components/ui/written-text';
import type { Vaccination } from '@/lib/api/family-health';
import { formatDay } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';

/** A vaccine that a child received, and when the next one is due. */
export function VaccinationCard({ vaccination }: { vaccination: Vaccination }) {
  const { t } = useTranslation();
  const { vaccineName, studentName, administeredAt, nextDueAt, notes } = vaccination;
  return (
    <EntryCard>
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{vaccineName}</Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 4 }}>
        {listOf([studentName, formatDay(administeredAt)])}
      </Text>
      {nextDueAt ? (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
          {t('common.labelled', {
            label: t('health.vaccines.nextBooster'),
            value: formatDay(nextDueAt),
          })}
        </Text>
      ) : null}
      {notes ? (
        <WrittenText style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
          {notes}
        </WrittenText>
      ) : null}
    </EntryCard>
  );
}
