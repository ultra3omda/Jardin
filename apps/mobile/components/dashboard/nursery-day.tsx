import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';

import { Card, Text } from '@klasso/ui-mobile';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { DayThread, DayThreadSkeleton } from '@/components/school-life/day-thread';
import { TextLink } from '@/components/ui/text-link';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { useJournalEntry, type DailyLogEntry } from '@/lib/api/journal';
import type { MyChild } from '@/lib/api/parent';
import type { ChildPresence } from '@/lib/dashboard/child-presence';
import { SPOTS } from '@/lib/illustrations';
import { useOpenScreen } from '@/lib/open-screen';
import { ChildName, PresenceNote } from './child-name';

interface NurseryDayProps {
  pupil: MyChild;
  /** The day it is at the school. */
  day: string;
  presence: ChildPresence;
  overview: DashboardOverview;
}

const PICTURE = 120;

/** A day nobody wrote about yet: the thread still opens on how the child was marked. */
function untoldDay({ id, firstName, lastName }: MyChild, date: string): DailyLogEntry {
  return {
    id: '',
    studentId: id,
    studentName: `${firstName} ${lastName}`,
    date,
    authorId: '',
    createdAt: '',
    updatedAt: '',
  };
}

/** The day of a child at the nursery, as far as it is told: the heart of the first screen. */
export function NurseryDay({ pupil, day, presence, overview }: NurseryDayProps) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const journal = useJournalEntry({ studentId: pupil.id, date: day });
  const { data: entry, isError, refetch } = journal;
  const status = presence.known === 'status' ? presence.status : null;
  // Absent or excused, the child was not there: no journal is waited for.
  const isAway = status === 'ABSENT' || status === 'EXCUSED';
  const activities = overview.activitiesToday ?? 0;
  return (
    <Card style={{ gap: 16 }}>
      <ChildName pupil={pupil} />
      <PresenceNote presence={presence} />
      {entry === undefined && !isError ? <DayThreadSkeleton /> : null}
      {entry === undefined ? null : (
        <DayThread entry={entry ?? untoldDay(pupil, day)} presence={status} />
      )}
      {status === 'ABSENT' ? (
        <View style={{ flexDirection: 'row', marginStart: -8 }}>
          <TextLink
            label={t('home.day.tellSchool')}
            onPress={() => openScreen('/(app)/messages/new')}
          />
        </View>
      ) : null}
      {entry === null && !isAway ? <NotWrittenYet /> : null}
      {isError && entry === undefined ? (
        <ChoicesNotLoaded message={t('journal.notLoaded')} onRetry={() => void refetch()} />
      ) : null}
      {activities > 0 ? (
        <View style={{ flexDirection: 'row', marginStart: -8 }}>
          <TextLink
            label={t('common.labelled', { label: t('home.figures.activities'), value: activities })}
            onPress={() => openScreen('/(app)/parent/activities')}
          />
        </View>
      ) : null}
    </Card>
  );
}

/** Not an error: the team writes the journal at the end of the day. */
function NotWrittenYet() {
  const { t } = useTranslation();
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Image
        source={SPOTS['journal-en-attente']}
        resizeMode="contain"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{ width: PICTURE, height: PICTURE }}
      />
      <Text variant="cardTitle" style={{ textAlign: 'center' }}>
        {t('home.journal.notWritten')}
      </Text>
      <Text variant="hint" tone="muted" style={{ textAlign: 'center' }}>
        {t('home.journal.writtenLater')}
      </Text>
    </View>
  );
}
