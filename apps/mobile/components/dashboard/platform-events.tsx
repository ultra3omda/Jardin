import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorState, Skeleton, Text, semantic, useDelayedFlag } from '@klasso/ui-mobile';
import { Written } from '@/components/ui/written';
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
  if (isLoading) return <EventsWaiting />;
  if (!data) {
    return (
      <ErrorState message={t('home.platform.auditNotLoaded')} onRetry={() => void refetch()} />
    );
  }
  if (data.items.length === 0) {
    return (
      <Text variant="hint" tone="muted">
        {t('home.platform.noEvent')}
      </Text>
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

/** A line of the log: what was done, where or by whom, and when. Read, not opened. */
function Event({ event, isFirst }: { event: AuditEntry; isFirst: boolean }) {
  const { t } = useTranslation();
  // Whoever works for Klasso has no school, hence the clock of Tunis.
  const timeZone = useSchoolTimeZone();
  const { action, tenantName, userEmail, createdAt } = event;
  const whereOrWho = tenantName ?? userEmail;
  return (
    <View
      accessible
      style={{
        minHeight: TOUCH_TARGET_PX.mobile,
        justifyContent: 'center',
        paddingVertical: 8,
        borderTopWidth: isFirst ? 0 : 1,
        borderTopColor: semantic.hairline,
      }}
    >
      <Text variant="hintStrong">{eventName(action, t)}</Text>
      {whereOrWho ? (
        <Written variant="hint" tone="muted">
          {whereOrWho}
        </Written>
      ) : null}
      <Text variant="hint" tone="muted">
        {formatMoment(createdAt, timeZone)}
      </Text>
    </View>
  );
}

const WAITING = ['42%', '58%', '36%'] as const;

/** The last lines of the log that are on their way, at their shape (MASTER.md § 8). */
function EventsWaiting() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16, paddingVertical: 8 }}
    >
      {WAITING.map((width) => (
        <View key={width} style={{ gap: 8 }}>
          <Skeleton width={width} height={14} />
          <Skeleton width="64%" height={12} />
        </View>
      ))}
    </View>
  );
}
