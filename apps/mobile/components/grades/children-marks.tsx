import { useState } from 'react';
import { Text, View } from 'react-native';

import { EmptyState, ErrorState, Picker, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { useMyGrades, type ChildGrades, type SubjectGrade } from '@/lib/api/evaluations';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { scoreText } from '@/lib/grades/marks';
import { useSchoolToday, useYearlyChoices } from '@/lib/grades/school-terms';
import { GradeChip } from './grade-chip';

interface ChildrenMarksProps {
  /** Only this child, on the screen of one child. */
  studentId?: string;
}

/** For a parent: the averages of their children by subject, for a term. */
export function ChildrenMarks({ studentId }: ChildrenMarksProps) {
  const [periodId, setPeriodId] = useState<string>();
  const { data, isError, refetch } = useMyGrades(periodId);
  const shownId = periodId ?? data?.[0]?.period?.id;
  const today = useSchoolToday();
  const terms = (useGradePeriods().data?.items ?? []).filter(
    ({ id, startDate }) => id === shownId || startDate.slice(0, today.length) <= today,
  );
  const choices = useYearlyChoices();
  const children = data?.filter((child) => !studentId || child.studentId === studentId);

  return (
    <View>
      {terms.length > 0 ? (
        <Picker
          label="Période"
          value={shownId ?? ''}
          onChange={setPeriodId}
          options={choices.ofTerms(terms)}
        />
      ) : null}
      {children ? (
        <Children marks={children} />
      ) : isError ? (
        <ErrorState
          message="Impossible de charger les notes."
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <View
          style={{ gap: 8 }}
          accessibilityRole="progressbar"
          accessibilityLabel="Chargement des notes"
        >
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={52} radius={radius.lg} />
          ))}
        </View>
      )}
    </View>
  );
}

function Children({ marks }: { marks: ChildGrades[] }) {
  if (marks.length === 0) {
    return (
      <EmptyState
        icon="school-outline"
        title="Aucun enfant rattaché à votre compte"
        description="L'établissement peut rattacher votre enfant à votre compte."
      />
    );
  }
  return marks.map((child) => <ChildMarks key={child.studentId} child={child} />);
}

function ChildMarks({ child }: { child: ChildGrades }) {
  const { childName, className, period, subjects, average } = child;
  const termName = period && `${period.name} ${period.schoolYear}`;

  return (
    <View style={{ marginBottom: 20, gap: 8 }}>
      <View>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 17, fontWeight: '700', color: colors.ink[900] }}
        >
          {childName}
        </Text>
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>
          {[className, termName].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {average === null ? null : (
        <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 13, color: colors.ink[500] }}>Moyenne générale</Text>
          <GradeChip value={average} />
        </View>
      )}
      {subjects.length === 0 ? (
        <Text style={{ fontSize: 13, color: colors.ink[700] }}>
          {period
            ? 'Aucune note dans cette période.'
            : "L'établissement n'a pas encore créé les périodes de l'année."}
        </Text>
      ) : null}
      {subjects.map((subject) => (
        <SubjectLine key={subject.subjectId} subject={subject} />
      ))}
    </View>
  );
}

/** Read in one go by a screen reader. */
function SubjectLine({ subject }: { subject: SubjectGrade }) {
  const { subjectName, subjectEmoji, coefficient, grade, outOf } = subject;
  return (
    <View
      accessible
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderColor: colors.paper[100],
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, color: colors.ink[700] }}>
          {subjectEmoji ? `${subjectEmoji} ` : ''}
          {subjectName}
        </Text>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>coef. {scoreText(coefficient)}</Text>
      </View>
      {grade === null ? (
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>En cours</Text>
      ) : (
        <GradeChip value={grade} outOf={outOf} />
      )}
    </View>
  );
}
