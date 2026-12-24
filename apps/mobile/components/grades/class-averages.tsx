import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import {
  useAdminClassPerf,
  useMyClasses,
  type AdminClassPerf,
  type ClassEvalStats,
  type Term,
} from '@/lib/api/evaluations';
import { GRADE_TONES } from '@/lib/grades/grade-tone';
import { GradeChip } from './grade-chip';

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
      <View style={{ gap: 10 }}>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 13, fontWeight: '700', color: colors.ink[500] }}
        >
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
    <View
      style={{ gap: 10 }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('evaluations.loadingClasses')}
    >
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={80} radius={radius.lg} />
      ))}
    </View>
  );
}

function TaughtClass({ charge }: { charge: ClassEvalStats }) {
  const { t } = useTranslation();
  const { className, subjectName, average, studentCount, doneCount } = charge;
  const percent = studentCount > 0 ? Math.round((doneCount / studentCount) * 100) : 0;
  const { color } = GRADE_TONES[percent === 100 ? 'good' : 'ok'];

  return (
    <ClassCard
      name={className}
      details={`${subjectName} · ${t('students.count', { count: studentCount })}`}
      average={average === null ? null : <GradeChip value={average} />}
    >
      <View
        style={{
          marginTop: 10,
          marginBottom: 4,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ fontSize: 11, color: colors.ink[500] }}>{t('marks.entered')}</Text>
        <Text style={{ fontSize: 11, fontWeight: '600', color }}>
          {doneCount}/{studentCount} ({percent} %)
        </Text>
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.line }}>
        <View
          style={{ height: 4, borderRadius: 2, width: `${percent}%`, backgroundColor: color }}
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
      average={
        overall === null ? (
          <Text style={{ fontSize: 14, color: colors.ink[500] }}>—</Text>
        ) : (
          <GradeChip value={overall} />
        )
      }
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
    <View
      accessible
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{name}</Text>
          <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 1 }}>{details}</Text>
        </View>
        {average}
      </View>
      {children}
    </View>
  );
}
