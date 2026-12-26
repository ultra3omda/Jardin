import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { StatusChip, Text } from '@klasso/ui-mobile';
import { EntryCard } from '@/components/ui/entry-card';
import { Written } from '@/components/ui/written';
import type { InfirmaryVisit } from '@/lib/api/family-health';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { currentIntlLocale } from '@/lib/i18n';

/** A visit to the infirmary, as the parents read it. */
export function InfirmaryVisitCard({ visit }: { visit: InfirmaryVisit }) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const { studentName, visitedAt, reason, treatment, temperature, outcome } = visit;
  const care = [
    treatment && t('common.labelled', { label: t('health.visits.treatment'), value: treatment }),
    temperature != null &&
      t('health.visits.temperature', { value: temperature.toLocaleString(currentIntlLocale()) }),
  ].filter(Boolean);
  return (
    <EntryCard>
      <View style={{ gap: 8 }}>
        <View>
          <Text variant="cardTitle">{studentName}</Text>
          <Text variant="hint" tone="muted">
            {formatMoment(visitedAt, timeZone)}
          </Text>
        </View>
        <StatusChip
          domain="infirmary"
          value={outcome}
          label={t(`health.visits.outcomes.${outcome}`)}
        />
        <Written>{reason}</Written>
        {care.map((line) => (
          <Text key={String(line)} variant="hint">
            {line}
          </Text>
        ))}
      </View>
    </EntryCard>
  );
}
