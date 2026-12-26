import { isoDateIn, whose } from '@ecole-saas/shared';
import { useQueries, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  StatusChip,
  Text,
  useDelayedFlag,
} from '@klasso/ui-mobile';
import { fetchAttendanceSheet } from '@/lib/api/attendance';
import { useMyClasses, type ClassSummary } from '@/lib/api/classes';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { JOURNAL_KEY, fetchJournal } from '@/lib/api/journal';
import { LIVE_DATA_STALE_MS } from '@/lib/api/live-data';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import type { TenantType } from '@/lib/auth/types';
import { firstToDo, groupStateOf, type GroupState } from '@/lib/dashboard/group-state';
import { SPOTS } from '@/lib/illustrations';
import { useOpenScreen } from '@/lib/open-screen';
import { useClassesOfYear } from '@/lib/school/class-years';
import { useHomeRead } from './home-scroll';
import { SectionTitle } from './section-title';

interface MyGroupsProps {
  overview: DashboardOverview;
  school: TenantType;
}

/**
 * The classes of a teacher today, one line each: where the class stands, and the one button of
 * the next thing to do. The roll call opens in one press (pages/accueil-enseignant.md).
 */
export function MyGroups({ overview, school }: MyGroupsProps) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyClasses(true);
  const isWaiting = useDelayedFlag(isLoading);
  return (
    <>
      <SectionTitle>{t('home.groups.title')}</SectionTitle>
      {isLoading ? (
        isWaiting ? (
          <Waiting />
        ) : null
      ) : data ? (
        <Groups all={data} overview={overview} school={school} />
      ) : (
        <ErrorState message={t('home.groups.notLoaded')} onRetry={() => void refetch()} />
      )}
    </>
  );
}

function Waiting() {
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16 }}
    >
      {[0, 1, 2].map((line) => (
        <Skeleton key={line} height={120} shape="block" />
      ))}
    </View>
  );
}

/** The key of the roll call itself: marked there, the line here says so at once. */
const sheetKey = (classId: string, day: string): QueryKey => ['attendance', 'sheet', classId, day];

/**
 * The registers are kept as what fills a form: the app never reads them again by itself, so a
 * call made on another device would not reach this screen. They are read again each time the
 * first screen is shown, and when it is pulled down — but not a register on which the roll call
 * is open at that moment (it is then read by two screens): what somebody is marking there is
 * left as they see it, and that screen reads the register itself when it saves.
 */
function useFreshRegisters(classes: ClassSummary[], day: string): void {
  const queryClient = useQueryClient();
  const shown = useRef<QueryKey[]>([]);
  useEffect(() => {
    shown.current = classes.map(({ id }) => sheetKey(id, day));
  }, [classes, day]);

  const readAgain = useCallback(
    () =>
      Promise.all(
        shown.current
          .filter((queryKey) => {
            const register = queryClient.getQueryCache().find({ queryKey });
            return register !== undefined && register.getObserversCount() <= 1;
          })
          // What is already on its way is not asked for twice.
          .map((queryKey) => queryClient.refetchQueries({ queryKey }, { cancelRefetch: false })),
      ),
    [queryClient],
  );
  useHomeRead(readAgain);
  useFocusEffect(
    useCallback(() => {
      void readAgain();
    }, [readAgain]),
  );
}

/** Where each class stands, read from its register and, at the nursery, from its journal. */
function useGroupStates(classes: ClassSummary[], day: string, keepsJournal: boolean) {
  useFreshRegisters(classes, day);
  const sheets = useQueries({
    queries: classes.map(({ id }) => ({
      queryKey: sheetKey(id, day),
      queryFn: () => fetchAttendanceSheet(id, day),
      staleTime: LIVE_DATA_STALE_MS,
    })),
  });
  const journals = useQueries({
    queries: classes.map(({ id }) => {
      const filters = { classId: id, date: day };
      return {
        queryKey: [...JOURNAL_KEY, 'entry', filters],
        queryFn: () => fetchJournal(filters, 1, 1),
        enabled: keepsJournal,
        staleTime: LIVE_DATA_STALE_MS,
      };
    }),
  });
  return classes.map((_, index) =>
    groupStateOf({
      sheet: sheets[index]?.data,
      journals: keepsJournal ? (journals[index]?.data?.total ?? null) : undefined,
    }),
  );
}

function Groups({ all, overview, school }: MyGroupsProps & { all: ClassSummary[] }) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const day = overview.today ?? isoDateIn(timeZone);
  const { classes } = useClassesOfYear(all);
  const keepsJournal = school === 'KINDERGARTEN';
  const states = useGroupStates(classes, day, keepsJournal);
  const next = firstToDo(states);

  if (classes.length === 0) {
    return (
      <EmptyState
        picture={SPOTS['aucun-groupe']}
        title={t('classes.noneMine')}
        description={t('home.groups.askDirection')}
      />
    );
  }
  return (
    <View style={{ gap: 16 }}>
      {classes.map((group, index) => (
        <Group
          key={group.id}
          group={group}
          state={states[index] ?? { step: 'unknown' }}
          isNext={index === next}
          keepsJournal={keepsJournal}
        />
      ))}
    </View>
  );
}

interface GroupProps {
  group: ClassSummary;
  state: GroupState;
  /** The one filled button of the screen is the next thing to do. */
  isNext: boolean;
  keepsJournal: boolean;
}

function Group({ group: { id, name, studentCount = 0 }, state, isNext, keepsJournal }: GroupProps) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const register = `/(app)/classes/attendance/${id}`;
  const action = {
    unknown: { label: t('rollCall.title'), said: t('rollCall.of', whose(name)), route: register },
    toCall: { label: t('rollCall.title'), said: t('rollCall.of', whose(name)), route: register },
    journal: { label: t('home.groups.fillJournal'), said: undefined, route: '/(app)/life' },
    done: {
      label: t('rollCall.read.see'),
      said: t('rollCall.read.of', whose(name)),
      route: register,
    },
  }[state.step];
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text variant="cardTitle">{name}</Text>
          <Text variant="hint" tone="muted">
            {t('students.count', { count: studentCount })}
          </Text>
        </View>
        <Standing state={state} keepsJournal={keepsJournal} />
      </View>
      <Button
        label={action.label}
        accessibilityLabel={
          action.said ?? t('common.labelled', { label: action.label, value: name })
        }
        variant={isNext ? 'primary' : 'secondary'}
        onPress={() => openScreen(action.route)}
      />
    </Card>
  );
}

/** Where the class stands, as a status: a shape, a word and a colour. Nothing while it is unknown. */
function Standing({ state, keepsJournal }: Pick<GroupProps, 'state' | 'keepsJournal'>) {
  const { t } = useTranslation();
  switch (state.step) {
    case 'unknown':
      return null;
    case 'toCall':
      return <StatusChip role="info" label={t('home.groups.toCall')} />;
    case 'journal':
      return (
        <StatusChip
          role="caution"
          label={t('common.labelled', {
            label: t('home.figures.journal'),
            value: t('common.shownOf', { shown: state.written, total: state.expected }),
          })}
        />
      );
    case 'done':
      return (
        <StatusChip
          role="positive"
          accessibilityLiveRegion="polite"
          label={keepsJournal ? t('home.groups.allDone') : t('home.groups.called')}
        />
      );
  }
}
