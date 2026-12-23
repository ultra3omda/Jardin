import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import {
  submissionLabel,
  useRecordStatus,
  type HomeworkSubmission,
  type SubmissionStatus,
} from '@/lib/api/homework';
import { StatusChoice } from './status-choice';

const STATUSES: { value: SubmissionStatus; color: string }[] = [
  { value: 'PENDING', color: colors.ink[500] },
  { value: 'SUBMITTED', color: colors.status.success500 },
  { value: 'LATE', color: colors.ambre[600] },
];

interface SubmissionCardProps {
  homeworkId: string;
  submission: HomeworkSubmission;
}

/** What one pupil handed in: a touch records it at once. */
export function SubmissionCard({ homeworkId, submission }: SubmissionCardProps) {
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
        borderColor: colors.paper[100],
        padding: 12,
        marginBottom: 8,
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>{studentName}</Text>
      {inClass ? null : <Detail text="N'est plus dans la classe" />}
      {feedback ? <Detail text={feedback} /> : null}
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        {STATUSES.map(({ value, color }) => (
          <StatusChoice
            key={value}
            name={`${studentName} : ${submissionLabel(value)}`}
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
          style={{ fontSize: 13, color: colors.status.danger500, marginTop: 8 }}
        >
          « {submissionLabel(recording.variables)} » n&apos;est pas enregistré.{' '}
          {recording.error.message}
        </Text>
      ) : null}
    </View>
  );
}

function Detail({ text }: { text: string }) {
  return <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>{text}</Text>;
}
