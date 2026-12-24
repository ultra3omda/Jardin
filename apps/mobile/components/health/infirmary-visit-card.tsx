import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import { EntryCard } from '@/components/ui/entry-card';
import { WrittenText } from '@/components/ui/written-text';
import type { InfirmaryOutcome, InfirmaryVisit } from '@/lib/api/family-health';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { currentIntlLocale } from '@/lib/i18n';

const OUTCOME_COLORS: Record<InfirmaryOutcome, string> = {
  RETURNED_TO_CLASS: colors.success,
  SENT_HOME: colors.action,
  REFERRED: colors.teal[700],
  EMERGENCY: colors.danger,
};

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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
          {studentName}
        </Text>
        <StatusChip
          label={t(`health.visits.outcomes.${outcome}`)}
          color={OUTCOME_COLORS[outcome]}
        />
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
        {formatMoment(visitedAt, timeZone)}
      </Text>
      <WrittenText style={{ fontSize: 13, color: colors.ink[700], lineHeight: 19, marginTop: 6 }}>
        {reason}
      </WrittenText>
      {care.map((line) => (
        <Text key={String(line)} style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
          {line}
        </Text>
      ))}
    </EntryCard>
  );
}
