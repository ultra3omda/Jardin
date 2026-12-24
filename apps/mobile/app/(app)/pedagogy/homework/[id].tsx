import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { AttachmentLink } from '@/components/school-life/attachment-link';
import { SubmissionCard } from '@/components/school-life/submission-card';
import { WrittenText } from '@/components/ui/written-text';
import { useHomeworkDetail, type Homework } from '@/lib/api/homework';
import { formatLongDay } from '@/lib/api/school-day';

/** Un devoir et ce que chaque élève en a rendu (enseignant, direction). */
export default function HomeworkDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, refetch } = useHomeworkDetail(id);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper[50], padding: 16, gap: 10 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={i === 0 ? 90 : 64} radius={radius.lg} />
        ))}
      </View>
    );
  }
  if (!data) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.paper[50],
          padding: 20,
          justifyContent: 'center',
        }}
      >
        <ErrorState message={t('homework.oneNotLoaded')} onRetry={() => void refetch()} />
      </View>
    );
  }

  const { homework, submissions } = data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
    >
      <Assignment homework={homework} />
      <Text
        accessibilityRole="header"
        style={{
          fontSize: 15,
          fontWeight: '700',
          color: colors.ink[900],
          marginTop: 20,
          marginBottom: 10,
        }}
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

function Assignment({ homework }: { homework: Homework }) {
  const { t } = useTranslation();
  const { title, className, subjectName, dueDate, instructions, attachmentUrl } = homework;
  const due = t('homework.dueOn', { day: formatLongDay(dueDate) });
  const facts = [className, subjectName, due];
  return (
    <>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 19, fontWeight: '700', color: colors.ink[900] }}
      >
        {title}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>
        {facts.filter(Boolean).join(' · ')}
      </Text>
      <View
        style={{
          backgroundColor: colors.white,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 14,
          marginTop: 12,
        }}
      >
        <WrittenText style={{ fontSize: 14, color: colors.ink[700], lineHeight: 20 }}>
          {instructions}
        </WrittenText>
        <AttachmentLink address={attachmentUrl} />
      </View>
    </>
  );
}
