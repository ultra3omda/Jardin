import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Card, EmptyState, ErrorState, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { AttachmentLink } from '@/components/homework/attachment-link';
import { SubmissionCard } from '@/components/homework/submission-card';
import { Coming } from '@/components/ui/coming';
import { WrittenText } from '@/components/ui/written-text';
import { useHomeworkDetail, type Homework } from '@/lib/api/homework';
import { formatLongDay } from '@/lib/api/school-day';
import { useRefreshControl } from '@/lib/use-refresh-control';

const PUPILS = [0, 1, 2];
/** The instructions, then the card of a pupil with its three statuses. */
const INSTRUCTIONS_HEIGHT = 96;
const PUPIL_HEIGHT = 112;

/** Un devoir et ce que chaque élève en a rendu (enseignant, direction). */
export default function HomeworkDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, refetch } = useHomeworkDetail(id);
  const refreshControl = useRefreshControl(refetch);

  if (isLoading) return <ComingHomework />;
  if (!data) {
    return (
      <View
        style={{ flex: 1, backgroundColor: semantic.page, padding: 16, justifyContent: 'center' }}
      >
        <ErrorState message={t('homework.oneNotLoaded')} onRetry={() => void refetch()} />
      </View>
    );
  }

  const { homework, submissions } = data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={refreshControl}
    >
      <Assignment homework={homework} />
      <Text
        variant="section"
        accessibilityRole="header"
        style={{ marginTop: 32, marginBottom: 12 }}
      >
        {t('homework.handedIn')}
      </Text>
      {submissions.length === 0 ? (
        <EmptyState icon="people-outline" title={t('students.noneInClass')} />
      ) : (
        submissions.map((submission) => (
          <SubmissionCard
            key={submission.studentId}
            homeworkId={homework.id}
            submission={submission}
          />
        ))
      )}
    </ScrollView>
  );
}

/** The instructions and the first pupils, where they will be. */
function ComingHomework() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, backgroundColor: semantic.page, padding: 16 }}>
      <Coming label={t('common.loading')} gap={12}>
        <Skeleton height={INSTRUCTIONS_HEIGHT} shape="block" />
        {PUPILS.map((pupil) => (
          <Skeleton key={pupil} height={PUPIL_HEIGHT} shape="block" />
        ))}
      </Coming>
    </View>
  );
}

function Assignment({ homework }: { homework: Homework }) {
  const { t } = useTranslation();
  const { title, className, subjectName, dueDate, instructions, attachmentUrl } = homework;
  const due = t('homework.dueOn', { day: formatLongDay(dueDate) });
  const facts = [className, subjectName, due];
  return (
    <>
      <Text variant="section" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="hint" tone="muted">
        {facts.filter(Boolean).join(' · ')}
      </Text>
      <Card style={{ marginTop: 12, gap: 4 }}>
        <WrittenText variant="body">{instructions}</WrittenText>
        <AttachmentLink address={attachmentUrl} />
      </Card>
    </>
  );
}
