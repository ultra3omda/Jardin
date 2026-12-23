import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { CardActions } from '@/components/ui/card-actions';
import type { HealthRecord } from '@/lib/api/health';
import { listOf } from '@/lib/i18n/punctuation';

interface HealthRecordCardProps {
  record: HealthRecord;
  onEdit: () => void;
  onRemove: () => void;
}

const SHOWN = [
  'bloodType',
  'allergies',
  'dietaryRestrictions',
  'chronicConditions',
  'medications',
] as const;

/** What to know of a pupil in an emergency. The doctor and the notes are in the form. */
export function HealthRecordCard({ record, onEdit, onRemove }: HealthRecordCardProps) {
  const { t } = useTranslation();
  const emergency = [record.emergencyContactName, record.emergencyContactPhone];
  const lines = [
    ...SHOWN.map((name) => ({ label: t(`health.fields.${name}`), value: record[name] })),
    { label: t('health.emergency'), value: listOf(emergency.filter((said) => said != null)) },
  ].filter(({ value }) => value);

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
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
        {record.studentName}
      </Text>
      {lines.map(({ label, value }) => (
        <Text key={label} style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
          {t('common.labelled', { label, value })}
        </Text>
      ))}
      <CardActions
        of={t('health.theRecordOf', { name: record.studentName })}
        onEdit={onEdit}
        onRemove={onRemove}
      />
    </View>
  );
}
