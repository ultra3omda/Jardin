import { isoDateIn } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Card, StatusChip, Text, semantic } from '@klasso/ui-mobile';
import { AttachmentLink } from '@/components/homework/attachment-link';
import { DueHeading } from '@/components/homework/due-heading';
import { PagedCards } from '@/components/school-life/paged-cards';
import { WrittenText } from '@/components/ui/written-text';
import {
  lineOfChild,
  submissionLabel,
  useChildrenHomework,
  type ChildHomework,
} from '@/lib/api/homework';
import { formatLongDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { dueHeadings } from '@/lib/homework/due-groups';
import { SPOTS } from '@/lib/illustrations';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Devoirs des enfants du parent, avec l'échéance et le statut de chacun. */
export default function ParentHomeworkScreen() {
  const { t } = useTranslation();
  const list = useChildrenHomework();
  const refreshControl = useRefreshControl(list.refetch);
  const today = isoDateIn(useSchoolTimeZone());
  const headings = dueHeadings(
    list.data?.items ?? [],
    lineOfChild,
    ({ dueDate }) => dueDate,
    today,
  );
  return (
    <ScrollView
      // Texts alone: in a browser, nothing else would let the keyboard scroll the page.
      tabIndex={0}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      <PagedCards
        list={list}
        keyOf={lineOfChild}
        failure={t('homework.notLoaded')}
        empty={{
          picture: SPOTS['aucun-devoir'],
          title: t('homework.none'),
          description: t('homework.noneForParents'),
        }}
        nextLabel={t('homework.earlier')}
      >
        {(homework) => (
          <>
            <DueHeading group={headings.get(lineOfChild(homework))} />
            <ChildHomeworkCard homework={homework} />
          </>
        )}
      </PagedCards>
    </ScrollView>
  );
}

/**
 * Many teachers do not record what is handed in: once the day has passed, nothing
 * tells whether the child did the work, and "À rendre" would worry for nothing.
 */
function StatusOf({ homework: { status, recorded, dueDate } }: { homework: ChildHomework }) {
  const { t } = useTranslation();
  const today = isoDateIn(useSchoolTimeZone());
  const isUnknown = !recorded && dueDate.slice(0, today.length) < today;
  if (isUnknown) return <StatusChip role="neutral" label={t('homework.duePassed')} />;
  return <StatusChip domain="submission" value={status} label={submissionLabel(status)} />;
}

function ChildHomeworkCard({ homework }: { homework: ChildHomework }) {
  const { t } = useTranslation();
  const { title, studentName, className, subjectName, instructions, attachmentUrl } = homework;
  return (
    <Card style={{ gap: 8, marginBottom: 12 }}>
      <View>
        <Text variant="cardTitle" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="hint" tone="muted">
          {[studentName, className, subjectName].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <StatusOf homework={homework} />
      <WrittenText variant="body">{instructions}</WrittenText>
      <Text variant="hintStrong">
        {t('homework.due', { day: formatLongDay(homework.dueDate) })}
      </Text>
      <AttachmentLink address={attachmentUrl} />
    </Card>
  );
}
