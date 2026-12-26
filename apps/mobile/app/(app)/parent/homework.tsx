import { isoDateIn } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { AttachmentLink } from '@/components/school-life/attachment-link';
import { PagedCards } from '@/components/school-life/paged-cards';
import { StatusChip } from '@/components/school-life/status-chip';
import { WrittenText } from '@/components/ui/written-text';
import {
  lineOfChild,
  submissionLabel,
  useChildrenHomework,
  type ChildHomework,
  type SubmissionStatus,
} from '@/lib/api/homework';
import { formatLongDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { SPOTS } from '@/lib/illustrations';

const STATUS_COLOR: Record<SubmissionStatus, string> = {
  PENDING: colors.warning,
  SUBMITTED: colors.success,
  LATE: colors.danger,
};

/** Devoirs des enfants du parent, avec l'échéance et le statut de chacun. */
export default function ParentHomeworkScreen() {
  const { t } = useTranslation();
  const list = useChildrenHomework();
  return (
    <ScrollView
      // Texts alone: in a browser, nothing else would let the keyboard scroll the page.
      tabIndex={0}
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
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
        {(homework) => <ChildHomeworkCard homework={homework} />}
      </PagedCards>
    </ScrollView>
  );
}

/**
 * Many teachers do not record what is handed in: once the day has passed, nothing
 * tells whether the child did the work, and "À rendre" would worry for nothing.
 */
function useStatusOf({ status, recorded, dueDate }: ChildHomework) {
  const { t } = useTranslation();
  const today = isoDateIn(useSchoolTimeZone());
  const isUnknown = !recorded && dueDate.slice(0, 10) < today;
  return isUnknown
    ? { label: t('homework.duePassed'), color: colors.ink[500] }
    : { label: submissionLabel(status), color: STATUS_COLOR[status] };
}

function ChildHomeworkCard({ homework }: { homework: ChildHomework }) {
  const { t } = useTranslation();
  const { title, studentName, className, subjectName, instructions, attachmentUrl } = homework;
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
        >
          {title}
        </Text>
        <StatusChip {...useStatusOf(homework)} />
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 3 }}>
        {[studentName, className, subjectName].filter(Boolean).join(' · ')}
      </Text>
      <WrittenText style={{ fontSize: 13, color: colors.ink[700], lineHeight: 19, marginTop: 8 }}>
        {instructions}
      </WrittenText>
      <Text style={{ fontSize: 13, color: colors.ink[900], fontWeight: '600', marginTop: 8 }}>
        {t('homework.due', { day: formatLongDay(homework.dueDate) })}
      </Text>
      <AttachmentLink address={attachmentUrl} />
    </View>
  );
}
