import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { StatusChip, Text } from '@klasso/ui-mobile';
import { EntryCard } from '@/components/ui/entry-card';
import { Written } from '@/components/ui/written';
import type { Vaccination } from '@/lib/api/family-health';
import { formatDay } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';

/** A vaccine that a child received, and when the next one is due. */
export function VaccinationCard({ vaccination }: { vaccination: Vaccination }) {
  const { t } = useTranslation();
  const { vaccineName, studentName, administeredAt, nextDueAt, notes } = vaccination;
  return (
    <EntryCard>
      <View style={{ gap: 8 }}>
        <View>
          <Text variant="cardTitle">{vaccineName}</Text>
          <Text variant="hint" tone="muted">
            {listOf([studentName, formatDay(administeredAt)])}
          </Text>
        </View>
        {/* Given is done; a booster the school wrote down is planned. */}
        {nextDueAt ? (
          <StatusChip role="info" label={t('health.vaccines.boosterDue')} />
        ) : (
          <StatusChip role="positive" label={t('health.vaccines.done')} />
        )}
        {nextDueAt ? (
          <Text variant="hint">
            {t('common.labelled', {
              label: t('health.vaccines.nextBooster'),
              value: formatDay(nextDueAt),
            })}
          </Text>
        ) : null}
        {notes ? <Written variant="hint">{notes}</Written> : null}
      </View>
    </EntryCard>
  );
}
