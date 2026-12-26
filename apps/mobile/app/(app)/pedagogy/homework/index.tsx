import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Fab, colors, radius } from '@klasso/ui-mobile';
import { PagedCards } from '@/components/school-life/paged-cards';
import { StatusChip } from '@/components/school-life/status-chip';
import { useHomeworkList, type Homework } from '@/lib/api/homework';
import { formatDay } from '@/lib/api/school-day';
import { SPOTS } from '@/lib/illustrations';

export default function HomeworkListScreen() {
  const { t } = useTranslation();
  const list = useHomeworkList();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }}>
        <PagedCards
          list={list}
          keyOf={({ id }) => id}
          failure={t('homework.notLoaded')}
          empty={{
            picture: SPOTS['aucun-devoir'],
            title: t('homework.none'),
            description: t('homework.giveFirst'),
          }}
          nextLabel={t('homework.earlier')}
        >
          {(homework) => <HomeworkCard homework={homework} />}
        </PagedCards>
      </ScrollView>
      <Fab
        label={t('homework.new')}
        extended
        onPress={() => router.push('/(app)/pedagogy/homework/new')}
      />
    </View>
  );
}

function HomeworkCard({ homework }: { homework: Homework }) {
  const { t } = useTranslation();
  const { id, title, className, subjectName, dueDate, submissionCount, submittedCount } = homework;
  const isDone = submissionCount > 0 && submittedCount === submissionCount;
  const day = formatDay(dueDate, { day: '2-digit', month: 'short', year: 'numeric' });
  const due = t('homework.dueOn', { day });
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/(app)/pedagogy/homework/[id]', params: { id } })}
      accessibilityRole="button"
      accessibilityLabel={t('homework.followOf', { title, class: className })}
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{title}</Text>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 3, marginBottom: 8 }}>
        {[className, subjectName, due].filter(Boolean).join(' · ')}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <StatusChip
          label={t('homework.handedInCount', { count: submittedCount })}
          color={isDone ? colors.success : colors.action}
        />
        {homework.attachmentUrl ? (
          <Text style={{ fontSize: 12, color: colors.ink[500] }}>
            📎 {t('homework.withAttachment')}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
