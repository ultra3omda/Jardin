import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { ErrorState, colors } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import { ADMIN_AUDIT_KEY, getAuditLogs, type AuditEntry } from '@/lib/api/admin';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { eventName } from '@/lib/dashboard/event-name';
import { SectionCard } from './section-card';

const ASKED = 20;
/** The whole log is on the website: these are only the last ones. */
const SHOWN = 15;

/** What was done last, on the platform and in every school. */
export function PlatformEvents() {
  const { t } = useTranslation();
  return (
    <SectionCard title={t('home.platform.auditLog')}>
      <LastEvents />
    </SectionCard>
  );
}

function LastEvents() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ADMIN_AUDIT_KEY,
    queryFn: () => getAuditLogs(1, ASKED),
  });
  if (isLoading) {
    return <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.ambre[500]} />;
  }
  if (!data) {
    return (
      <ErrorState message={t('home.platform.auditNotLoaded')} onRetry={() => void refetch()} />
    );
  }
  if (data.items.length === 0) {
    return (
      <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('home.platform.noEvent')}</Text>
    );
  }
  return (
    <>
      {data.items.slice(0, SHOWN).map((event, index) => (
        <Event key={event.id} event={event} isFirst={index === 0} />
      ))}
    </>
  );
}

function Event({ event, isFirst }: { event: AuditEntry; isFirst: boolean }) {
  const { t } = useTranslation();
  // Whoever works for Klasso has no school, hence the clock of Tunis.
  const timeZone = useSchoolTimeZone();
  const { action, tenantName, userEmail, createdAt } = event;
  const whereOrWho = tenantName ?? userEmail;
  const detail = { fontSize: 12, color: colors.ink[500], marginTop: 2 };
  return (
    <View
      accessible
      style={{
        paddingVertical: 8,
        borderTopWidth: isFirst ? 0 : 1,
        borderTopColor: colors.line,
      }}
    >
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[900] }}>
        {eventName(action, t)}
      </Text>
      {whereOrWho ? <WrittenText style={detail}>{whereOrWho}</WrittenText> : null}
      <Text style={detail}>{formatMoment(createdAt, timeZone)}</Text>
    </View>
  );
}
