import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  Text,
  semantic,
  useTheme,
} from '@klasso/ui-mobile';
import { Coming } from '@/components/ui/coming';
import {
  useAdminClassPerf,
  useMyClasses,
  type AdminClassPerf,
  type ClassEvalStats,
  type Term,
} from '@/lib/api/evaluations';
import { Mark } from './mark';

const PLACEHOLDERS = [0, 1, 2];
/** A card with the name of a class, a line of details and its gauge. */
const CARD_HEIGHT = 96;
const GAUGE_HEIGHT = 4;

/** TEACHER: how far the marks of the term are, for each class and subject in their charge. */
export function TaughtClasses({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <ClassList
      classes={useMyClasses()}
      title={title}
      whenEmpty={t('evaluations.noClassTaught')}
      row={(charge) => (
        <TaughtClass key={`${charge.classId} ${charge.subjectName}`} charge={charge} />
      )}
    />
  );
}

/** SCHOOL_ADMIN: the average of each class in the term. */
export function SchoolClasses() {
  const { t } = useTranslation();
  return (
    <ClassList
      classes={useAdminClassPerf()}
      title={t('evaluations.resultsByClass')}
      whenEmpty={t('evaluations.noClassYet')}
      row={(perf) => <SchoolClass key={perf.classId} perf={perf} />}
    />
  );
}

interface ClassListProps<T> {
  classes: UseQueryResult<T[]>;
  title: string;
  whenEmpty: string;
  row: (item: T) => ReactElement;
}

/** The classes under the term they are read for, or the reason why there is none. */
function ClassList<T extends { period: Term }>(props: ClassListProps<T>) {
  const { t } = useTranslation();
  const { data, isError, refetch } = props.classes;
  if (data?.length === 0) {
    return (
      <EmptyState icon="school-outline" title={t('fields.noClass')} description={props.whenEmpty} />
    );
  }
  if (data) {
    return (
      <View style={{ gap: 12 }}>
        <Text variant="section" accessibilityRole="header">
          {props.title} · {data[0].period.name}
        </Text>
        {data.map(props.row)}
      </View>
    );
  }
  if (isError) {
    return (
      <ErrorState
        message={t('fields.classesNotLoaded')}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  return (
    <Coming label={t('evaluations.loadingClasses')} gap={12}>
      {PLACEHOLDERS.map((placeholder) => (
        <Skeleton key={placeholder} height={CARD_HEIGHT} shape="block" />
      ))}
    </Coming>
  );
}

function TaughtClass({ charge }: { charge: ClassEvalStats }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { className, subjectName, average, studentCount, doneCount } = charge;
  const percent = studentCount > 0 ? Math.round((doneCount / studentCount) * 100) : 0;

  return (
    <ClassCard
      name={className}
      details={`${subjectName} · ${t('students.count', { count: studentCount })}`}
      average={average === null ? null : <Mark value={average} />}
    >
      <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="hint" tone="muted">
          {t('marks.entered')}
        </Text>
        <Text variant="hint">
          {doneCount}/{studentCount} ({percent} %)
        </Text>
      </View>
      {/* How far the entry is: a quantity, in the colour that acts. The figures say the rest. */}
      <View
        style={{
          height: GAUGE_HEIGHT,
          marginTop: 4,
          borderRadius: GAUGE_HEIGHT,
          backgroundColor: semantic.sunken,
        }}
      >
        <View
          style={{
            height: GAUGE_HEIGHT,
            borderRadius: GAUGE_HEIGHT,
            width: `${percent}%`,
            backgroundColor: theme.primary,
          }}
        />
      </View>
    </ClassCard>
  );
}

function SchoolClass({ perf }: { perf: AdminClassPerf }) {
  const { t } = useTranslation();
  const { className, studentCount, topSubject, overall } = perf;
  const details = [
    t('students.count', { count: studentCount }),
    topSubject && t('evaluations.best', { subject: topSubject }),
  ];
  return (
    <ClassCard
      name={className}
      details={details.filter(Boolean).join(' · ')}
      average={overall === null ? <Text tone="muted">—</Text> : <Mark value={overall} />}
    />
  );
}

interface ClassCardProps {
  name: string;
  details: string;
  average: ReactNode;
  children?: ReactNode;
}

/** Read in one go by a screen reader. */
function ClassCard({ name, details, average, children }: ClassCardProps) {
  return (
    <Card>
      <View accessible>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text variant="cardTitle">{name}</Text>
            <Text variant="hint" tone="muted">
              {details}
            </Text>
          </View>
          {average}
        </View>
        {children}
      </View>
    </Card>
  );
}
