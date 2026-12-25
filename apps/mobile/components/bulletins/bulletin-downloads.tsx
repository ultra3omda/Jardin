import { Ionicons } from '@expo/vector-icons';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import {
  openReportCard,
  useMyChildrenBulletins,
  type ChildBulletinEntry,
  type ChildBulletins,
} from '@/lib/api/bulletins';
import { savesDocuments } from '@/lib/api/documents';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';

/** Les bulletins officiels (PDF) d'un enfant : ceux que l'établissement a émis, et eux seuls. */
export function BulletinDownloads({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const { data, isError, refetch } = useMyChildrenBulletins();
  const child = data?.find((each) => each.studentId === studentId);

  return (
    <View
      style={{
        marginTop: 8,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginBottom: 8 }}
      >
        {t('reportCards.title')}
      </Text>
      {child && child.bulletins.length > 0 ? (
        child.bulletins.map((bulletin) => (
          <Bulletin key={bulletin.gradePeriodId} child={child} bulletin={bulletin} />
        ))
      ) : data ? (
        <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[500] }}>
          {t('reportCards.none')}
        </Text>
      ) : isError ? (
        <ErrorState
          message={t('reportCards.notLoaded')}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <View accessibilityRole="progressbar" accessibilityLabel={t('reportCards.loading')}>
          <Skeleton height={20} />
        </View>
      )}
    </View>
  );
}

function fileName({ studentName }: ChildBulletins, bulletin: ChildBulletinEntry): string {
  const { gradePeriodName, schoolYear } = bulletin;
  return `bulletin_${studentName}_${gradePeriodName}_${schoolYear}`.replace(/\s+/g, '_');
}

function Bulletin({ child, bulletin }: { child: ChildBulletins; bulletin: ChildBulletinEntry }) {
  const { t } = useTranslation();
  const { gradePeriodId, gradePeriodName, schoolYear } = bulletin;
  const opening = useMutation({
    mutationFn: () =>
      openReportCard({
        studentId: child.studentId,
        gradePeriodId,
        fileName: fileName(child, bulletin),
      }),
  });
  const isSaved = savesDocuments();

  return (
    <View>
      <Pressable
        onPress={() => opening.mutate()}
        disabled={opening.isPending}
        accessibilityRole="button"
        accessibilityLabel={t(isSaved ? 'reportCards.downloadOf' : 'reportCards.openOf', {
          term: gradePeriodName,
          ...whose(child.studentName),
        })}
        aria-busy={opening.isPending}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
      >
        <Ionicons
          name={isSaved ? 'download-outline' : 'open-outline'}
          size={18}
          color={colors.action}
        />
        <Text style={{ flex: 1, fontSize: 14, color: colors.ink[900] }}>
          {`${gradePeriodName} (${schoolYear})`}
        </Text>
        {opening.isPending ? <ActivityIndicator size="small" color={colors.ambre[500]} /> : null}
      </Pressable>
      {opening.isError ? (
        <Text accessibilityRole="alert" style={{ fontSize: 13, color: PROBLEM_TEXT }}>
          {opening.error.message}
        </Text>
      ) : null}
    </View>
  );
}
