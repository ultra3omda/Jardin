import { RADIUS_PX, STATUS_SHAPE, TOUCH_TARGET_PX, statusRoleOf } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Choice, Icon, Text, haptic, semantic, statusColors } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import {
  submissionLabel,
  useRecordStatus,
  type HomeworkSubmission,
  type SubmissionStatus,
} from '@/lib/api/homework';

const STATUSES: readonly SubmissionStatus[] = ['PENDING', 'SUBMITTED', 'LATE'];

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
    <Card style={{ gap: 8, marginBottom: 8 }}>
      <View>
        <Text variant="cardTitle">{studentName}</Text>
        {inClass ? null : (
          <Text variant="hint" tone="muted">
            {t('homework.leftClass')}
          </Text>
        )}
        {feedback ? (
          <WrittenText variant="hint" tone="muted">
            {feedback}
          </WrittenText>
        ) : null}
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={studentName}
        style={{ flexDirection: 'row', gap: 8 }}
      >
        {STATUSES.map((value) => (
          <StatusOption
            key={value}
            status={value}
            name={t('common.labelled', { label: studentName, value: submissionLabel(value) })}
            isChosen={status === value}
            onChoose={() => {
              haptic('selection');
              recording.mutate(value);
            }}
          />
        ))}
      </View>
      {recording.isError ? (
        <NotSaved status={recording.variables} reason={recording.error.message} />
      ) : null}
    </Card>
  );
}

function NotSaved({ status, reason }: { status: SubmissionStatus; reason: string }) {
  const { t } = useTranslation();
  return (
    <Text variant="hint" tone="negative" accessibilityRole="alert">
      {t('homework.statusNotSaved', { status: submissionLabel(status), reason })}
    </Text>
  );
}

interface StatusOptionProps {
  status: SubmissionStatus;
  /** What a screen reader says: the pupil and the status. */
  name: string;
  isChosen: boolean;
  onChoose: () => void;
}

/** One of the three statuses, side by side: the one chosen takes its shape and its colour. */
function StatusOption({ status, name, isChosen, onChoose }: StatusOptionProps) {
  const role = statusRoleOf('submission', status);
  const { fg, bg } = statusColors[role];
  return (
    <Choice
      role="radio"
      isChosen={isChosen}
      onPress={onChoose}
      accessibilityLabel={name}
      style={{
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        minHeight: TOUCH_TARGET_PX.mobile,
        paddingVertical: 6,
        paddingHorizontal: 6,
        borderRadius: RADIUS_PX.control,
        borderWidth: 1,
        borderColor: isChosen ? fg : semantic.control,
        backgroundColor: isChosen ? bg : semantic.card,
      }}
    >
      {isChosen ? <Icon name={STATUS_SHAPE[role]} size={16} color={fg} /> : null}
      <Text
        variant="hintStrong"
        style={{ flexShrink: 1, textAlign: 'center', color: isChosen ? fg : semantic.textMuted }}
      >
        {submissionLabel(status)}
      </Text>
    </Choice>
  );
}
