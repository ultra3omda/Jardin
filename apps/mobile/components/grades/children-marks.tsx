import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Card, EmptyState, ErrorState, Picker, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { Coming } from '@/components/ui/coming';
import { useMyGrades, type ChildGrades, type SubjectGrade } from '@/lib/api/evaluations';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { scoreText } from '@/lib/grades/marks';
import { useSchoolToday, useYearlyChoices } from '@/lib/grades/school-terms';
import { Mark } from './mark';

interface ChildrenMarksProps {
  /** Only this child, on the screen of one child. */
  studentId?: string;
}

/** A row a parent reads at arm's length (MASTER.md § 3). */
const ROW_HEIGHT = 64;
const PLACEHOLDERS = [0, 1, 2];

/** For a parent: the averages of their children by subject, for a term. */
export function ChildrenMarks({ studentId }: ChildrenMarksProps) {
  const { t } = useTranslation();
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
          label={t('marks.term')}
          value={shownId ?? ''}
          onChange={setPeriodId}
          options={choices.ofTerms(terms)}
        />
      ) : null}
      {children ? (
        <Children marks={children} />
      ) : isError ? (
        <ErrorState
          message={t('marks.notLoaded')}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <Coming label={t('marks.loading')}>
          {PLACEHOLDERS.map((placeholder) => (
            <Skeleton key={placeholder} height={ROW_HEIGHT} shape="block" />
          ))}
        </Coming>
      )}
    </View>
  );
}

function Children({ marks }: { marks: ChildGrades[] }) {
  const { t } = useTranslation();
  if (marks.length === 0) {
    return (
      <EmptyState
        icon="school-outline"
        title={t('children.none')}
        description={t('children.noneText')}
      />
    );
  }
  return marks.map((child) => <ChildMarks key={child.studentId} child={child} />);
}

function ChildMarks({ child }: { child: ChildGrades }) {
  const { t } = useTranslation();
  const { childName, className, period, subjects, average } = child;
  const termName = period && `${period.name} ${period.schoolYear}`;

  return (
    <View style={{ marginBottom: 32, gap: 12 }}>
      <View>
        <Text variant="section" accessibilityRole="header">
          {childName}
        </Text>
        <Text variant="hint" tone="muted">
          {[className, termName].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {average === null ? null : (
        <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text tone="muted">{t('marks.overall')}</Text>
          <Mark value={average} />
        </View>
      )}
      {subjects.length === 0 ? (
        <Text tone="muted">{period ? t('marks.noneInTerm') : t('marks.noTerm')}</Text>
      ) : (
        <Card style={{ paddingVertical: 0 }}>
          {subjects.map((subject, index) => (
            <SubjectLine key={subject.subjectId} subject={subject} isFirst={index === 0} />
          ))}
        </Card>
      )}
    </View>
  );
}

const LINE: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  minHeight: ROW_HEIGHT,
  paddingVertical: 10,
};

/** Read in one go by a screen reader. */
function SubjectLine({ subject, isFirst }: { subject: SubjectGrade; isFirst: boolean }) {
  const { t } = useTranslation();
  const { subjectName, subjectEmoji, coefficient, grade, outOf } = subject;
  const above = isFirst ? null : { borderTopWidth: 1, borderTopColor: semantic.hairline };
  return (
    <View accessible style={[LINE, above]}>
      <View style={{ flex: 1 }}>
        <Text>
          {subjectEmoji ? `${subjectEmoji} ` : ''}
          {subjectName}
        </Text>
        <Text variant="hint" tone="muted">
          {t('marks.coefficient', { value: scoreText(coefficient) })}
        </Text>
      </View>
      {grade === null ? (
        <Text variant="hint" tone="muted">
          {t('marks.inProgress')}
        </Text>
      ) : (
        <Mark value={grade} outOf={outOf} />
      )}
    </View>
  );
}
