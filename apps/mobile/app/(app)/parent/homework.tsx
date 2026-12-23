import { isoDateIn } from '@ecole-saas/shared';
import { ScrollView, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { AttachmentLink } from '@/components/school-life/attachment-link';
import { PagedCards } from '@/components/school-life/paged-cards';
import { StatusChip } from '@/components/school-life/status-chip';
import {
  lineOfChild,
  submissionLabel,
  useChildrenHomework,
  type ChildHomework,
  type SubmissionStatus,
} from '@/lib/api/homework';
import { formatLongDay, useSchoolTimeZone } from '@/lib/api/school-day';

const STATUS_COLOR: Record<SubmissionStatus, string> = {
  PENDING: colors.gold[700],
  SUBMITTED: colors.status.success500,
  LATE: colors.status.danger500,
};

/** Devoirs des enfants du parent, avec l'échéance et le statut de chacun. */
export default function ParentHomeworkScreen() {
  const list = useChildrenHomework();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <PagedCards
        list={list}
        keyOf={lineOfChild}
        failure="Impossible de charger les devoirs."
        empty={{
          icon: 'reader-outline',
          title: 'Aucun devoir',
          description: 'Les devoirs de vos enfants apparaîtront ici.',
        }}
        nextLabel="Voir les devoirs précédents"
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
  const today = isoDateIn(useSchoolTimeZone());
  const isUnknown = !recorded && dueDate.slice(0, 10) < today;
  return isUnknown
    ? { label: 'Échéance passée', color: colors.ink[500] }
    : { label: submissionLabel(status), color: STATUS_COLOR[status] };
}

function ChildHomeworkCard({ homework }: { homework: ChildHomework }) {
  const { title, studentName, className, subjectName, instructions, attachmentUrl } = homework;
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
      <Text style={{ fontSize: 13, color: colors.ink[700], lineHeight: 19, marginTop: 8 }}>
        {instructions}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[900], fontWeight: '600', marginTop: 8 }}>
        Pour le {formatLongDay(homework.dueDate)}
      </Text>
      {attachmentUrl ? <AttachmentLink address={attachmentUrl} /> : null}
    </View>
  );
}
