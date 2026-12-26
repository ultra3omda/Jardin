import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { Icon, Text } from '@klasso/ui-mobile';
import { CardActions } from '@/components/ui/card-actions';
import { EntryCard } from '@/components/ui/entry-card';
import { PhoneLink } from '@/components/ui/phone-link';
import type { HealthRecord } from '@/lib/api/health';

interface HealthRecordCardProps {
  record: HealthRecord;
  /** What the staff can do with it; left out, the card is only read. */
  actions?: { onEdit: () => void; onRemove: () => void };
}

/** Kept here, so that the icon is not drawn again with the card. */
const BESIDE_THE_FIRST_LINE = { marginTop: 2 };

/** What somebody has to act on at once: read first, with a shape and in the colour of an action. */
const NEEDS_AN_ACTION = ['allergies', 'medications'] as const;
const TO_KNOW = ['bloodType', 'dietaryRestrictions', 'chronicConditions'] as const;

/**
 * What to know of a pupil in an emergency. The doctor and the notes are in the
 * form of the staff; the parents, who have none, find them here.
 */
export function HealthRecordCard({ record, actions }: HealthRecordCardProps) {
  const { t } = useTranslation();
  const toKnow = actions ? TO_KNOW : ([...TO_KNOW, 'notes'] as const);

  return (
    <EntryCard>
      <Text variant="cardTitle">{record.studentName}</Text>
      <View style={{ gap: 4, marginTop: 8 }}>
        {NEEDS_AN_ACTION.filter((name) => record[name]).map((name) => (
          <View key={name} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Icon name="alert" size={16} tone="negative" style={BESIDE_THE_FIRST_LINE} />
            <Text variant="hint" style={{ flex: 1 }}>
              <Text variant="hintStrong" tone="negative">
                {t('common.colon', { label: t(`health.fields.${name}`) })}
              </Text>{' '}
              {record[name]}
            </Text>
          </View>
        ))}
        {toKnow
          .filter((name) => record[name])
          .map((name) => (
            <Text key={name} variant="hint">
              {t('common.labelled', { label: t(`health.fields.${name}`), value: record[name] })}
            </Text>
          ))}
      </View>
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
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 12,
        marginTop: 4,
      }}
    >
      <Text variant="hint">
        {name ? t('common.labelled', { label, value: name }) : t('common.colon', { label })}
      </Text>
      {phone ? <PhoneLink number={phone} /> : null}
    </View>
  );
}
