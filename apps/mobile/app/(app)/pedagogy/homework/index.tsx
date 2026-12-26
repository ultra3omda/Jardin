import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { Card, Fab, Icon, StatusChip, Text, semantic } from '@klasso/ui-mobile';
import { DueHeading } from '@/components/homework/due-heading';
import { PagedCards } from '@/components/school-life/paged-cards';
import { useHomeworkList, type Homework } from '@/lib/api/homework';
import { formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { dueHeadings } from '@/lib/homework/due-groups';
import { SPOTS } from '@/lib/illustrations';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Keeps the last homework above the floating button. */
const ROOM_FOR_BUTTON = 96;

export default function HomeworkListScreen() {
  const { t } = useTranslation();
  const list = useHomeworkList();
  const refreshControl = useRefreshControl(list.refetch);
  const today = isoDateIn(useSchoolTimeZone());
  const headings = dueHeadings(
    list.data?.items ?? [],
    ({ id }) => id,
    ({ dueDate }) => dueDate,
    today,
  );
  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16, paddingBottom: ROOM_FOR_BUTTON }}
      >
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
          {(homework) => (
            <>
              <DueHeading group={headings.get(homework.id)} />
              <HomeworkCard homework={homework} />
            </>
          )}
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
    <Card
      onPress={() => router.push({ pathname: '/(app)/pedagogy/homework/[id]', params: { id } })}
      accessibilityLabel={t('homework.followOf', { title, class: className })}
      style={{ marginBottom: 12 }}
    >
      <Text variant="cardTitle">{title}</Text>
      <Text variant="hint" tone="muted">
        {[className, subjectName, due].filter(Boolean).join(' · ')}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          marginTop: 8,
        }}
      >
        {/* Everybody handed it in: done. Until then it is only what is planned. */}
        <StatusChip
          role={isDone ? 'positive' : 'info'}
          label={t('homework.handedInCount', { count: submittedCount })}
        />
        {homework.attachmentUrl ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="attach" size={16} tone="muted" />
            <Text variant="hint" tone="muted">
              {t('homework.withAttachment')}
            </Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}
