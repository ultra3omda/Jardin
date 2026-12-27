import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { TOUCH_TARGET_PX, whose } from '@ecole-saas/shared';
import { Card, ErrorState, Icon, Skeleton, Tap, Text, useTheme } from '@klasso/ui-mobile';
import { Coming } from '@/components/ui/coming';
import {
  openReportCard,
  useMyChildrenBulletins,
  type ChildBulletinEntry,
  type ChildBulletins,
} from '@/lib/api/bulletins';
import { savesDocuments } from '@/lib/api/documents';

/** Les bulletins officiels (PDF) d'un enfant : ceux que l'établissement a émis, et eux seuls. */
export function BulletinDownloads({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const { data, isError, refetch } = useMyChildrenBulletins();
  const child = data?.find((each) => each.studentId === studentId);

  return (
    <View style={{ gap: 12 }}>
      <Text variant="section" accessibilityRole="header">
        {t('reportCards.title')}
      </Text>
      {child && child.bulletins.length > 0 ? (
        <Card style={{ paddingVertical: 4 }}>
          {child.bulletins.map((bulletin) => (
            <Bulletin key={bulletin.gradePeriodId} child={child} bulletin={bulletin} />
          ))}
        </Card>
      ) : data ? (
        <Text tone="muted">{t('reportCards.none')}</Text>
      ) : isError ? (
        <ErrorState
          message={t('reportCards.notLoaded')}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <Coming label={t('reportCards.loading')}>
          <Skeleton height={TOUCH_TARGET_PX.mobile} shape="block" />
        </Coming>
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
  const theme = useTheme();

  return (
    <View>
      <Tap
        onPress={() => opening.mutate()}
        disabled={opening.isPending}
        accessibilityLabel={t(isSaved ? 'reportCards.downloadOf' : 'reportCards.openOf', {
          term: gradePeriodName,
          ...whose(child.studentName),
        })}
        aria-busy={opening.isPending}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <Icon name={isSaved ? 'download' : 'external'} tone="action" />
        <Text style={{ flex: 1 }}>{`${gradePeriodName} (${schoolYear})`}</Text>
        {/* The report card is being made: the row is the button, and its wheel turns. */}
        {opening.isPending ? <ActivityIndicator size="small" color={theme.primaryText} /> : null}
      </Tap>
      {opening.isError ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert">
          {opening.error.message}
        </Text>
      ) : null}
    </View>
  );
}
