import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { CardActions } from '@/components/ui/card-actions';
import type { HealthRecord } from '@/lib/api/health';

interface HealthRecordCardProps {
  record: HealthRecord;
  onEdit: () => void;
  onRemove: () => void;
}

/** What to know of a pupil in an emergency. The doctor and the notes are in the form. */
export function HealthRecordCard({ record, onEdit, onRemove }: HealthRecordCardProps) {
  const emergency = [record.emergencyContactName, record.emergencyContactPhone];
  const lines = [
    ['Groupe', record.bloodType],
    ['Allergies', record.allergies],
    ['Régime alimentaire', record.dietaryRestrictions],
    ['Affections', record.chronicConditions],
    ['Traitements', record.medications],
    ['Urgence', emergency.filter(Boolean).join(', ')],
  ].filter(([, text]) => text);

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
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
        {record.studentName}
      </Text>
      {lines.map(([label, text]) => (
        <Text key={label} style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
          {label} : {text}
        </Text>
      ))}
      <CardActions of={`le dossier de ${record.studentName}`} onEdit={onEdit} onRemove={onRemove} />
    </View>
  );
}
