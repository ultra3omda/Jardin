import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import {
  submissionLabel,
  useRecordStatus,
  type HomeworkSubmission,
  type SubmissionStatus,
} from '@/lib/api/homework';
import { StatusChoice } from './status-choice';

const STATUSES: { value: SubmissionStatus; color: string }[] = [
  { value: 'PENDING', color: colors.ink[500] },
  { value: 'SUBMITTED', color: colors.success },
  { value: 'LATE', color: colors.action },
];

interface SubmissionCardProps {
  homeworkId: string;
  submission: HomeworkSubmission;
}

/** What one pupil handed in: a touch records it at once. */
export function SubmissionCard({ homeworkId, submission }: SubmissionCardProps) {
  const { t } = useTranslation();
  const { studentId, studentName, inClass, feedback } = submission;
  const recording = useRecordStatus(homeworkId, studentId);
  // While it is being saved, the choice just made; after a failure, what is stored.
  const status = recording.isPending ? recording.variables : submission.status;

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 12,
        marginBottom: 8,
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>{studentName}</Text>
      {inClass ? null : (
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>
          {t('homework.leftClass')}
        </Text>
      )}
      {feedback ? (
        <WrittenText style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>
          {feedback}
        </WrittenText>
      ) : null}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={studentName}
        style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}
      >
        {STATUSES.map(({ value, color }) => (
          <StatusChoice
            key={value}
            name={t('common.labelled', { label: studentName, value: submissionLabel(value) })}
            label={submissionLabel(value)}
            color={color}
            isChosen={status === value}
            onChoose={() => recording.mutate(value)}
          />
        ))}
      </View>
      {recording.isError ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: colors.danger, marginTop: 8 }}
        >
          {t('homework.statusNotSaved', {
            status: submissionLabel(recording.variables),
            reason: recording.error.message,
          })}
        </Text>
      ) : null}
    </View>
  );
}
