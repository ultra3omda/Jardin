import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { colors } from '@klasso/ui-mobile';
import { CardActions } from '@/components/ui/card-actions';
import { EntryCard } from '@/components/ui/entry-card';
import { PhoneLink } from '@/components/ui/phone-link';
import type { HealthRecord } from '@/lib/api/health';

interface HealthRecordCardProps {
  record: HealthRecord;
  /** What the staff can do with it; left out, the card is only read. */
  actions?: { onEdit: () => void; onRemove: () => void };
}

const IN_AN_EMERGENCY = [
  'bloodType',
  'allergies',
  'dietaryRestrictions',
  'chronicConditions',
  'medications',
] as const;

/**
 * What to know of a pupil in an emergency. The doctor and the notes are in the
 * form of the staff; the parents, who have none, find them here.
 */
export function HealthRecordCard({ record, actions }: HealthRecordCardProps) {
  const { t } = useTranslation();
  const shown = actions ? IN_AN_EMERGENCY : ([...IN_AN_EMERGENCY, 'notes'] as const);

  return (
    <EntryCard>
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
        {record.studentName}
      </Text>
      {shown
        .filter((name) => record[name])
        .map((name) => (
          <Text key={name} style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
            {t('common.labelled', { label: t(`health.fields.${name}`), value: record[name] })}
          </Text>
        ))}
      <Contact
        label={t('health.emergency')}
        name={record.emergencyContactName}
        phone={record.emergencyContactPhone}
      />
      {actions ? (
        <CardActions of={t('health.theRecordOf', whose(record.studentName))} {...actions} />
      ) : (
        <Contact
          label={t('health.fields.doctorName')}
          name={record.doctorName}
          phone={record.doctorPhone}
        />
      )}
    </EntryCard>
  );
}

interface ContactProps {
  label: string;
  name?: string | null;
  phone?: string | null;
}

function Contact({ label, name, phone }: ContactProps) {
  const { t } = useTranslation();
  if (!name && !phone) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
      <Text style={{ fontSize: 13, color: colors.ink[700], marginVertical: 4 }}>
        {name ? t('common.labelled', { label, value: name }) : t('common.colon', { label })}
      </Text>
      {phone ? <PhoneLink number={phone} /> : null}
    </View>
  );
}
