'use client';

import { useTranslations } from 'next-intl';

import { GradeInInk } from '@/components/grades/grade-in-ink';
import type { DashboardRecentGrade } from '@/lib/api/dashboard';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

import { NothingYet, Panel } from './panel';

/** The scale on which marks are compared, whatever each test was marked out of. */
const OUT_OF = 20;
/**
 * Four columns do not fit on a phone: there, a mark takes two lines, who and the mark, then the
 * subject and the date.
 */
const COLUMNS =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 sm:grid-cols-[1fr_1.5fr_0.6fr_0.7fr] sm:gap-2';

interface Props {
  grades: DashboardRecentGrade[];
  /** Those of their own children, for a parent. */
  isFamily: boolean;
}

/** The last marks of this school year. */
export function NotesPanel({ grades, isFamily }: Props) {
  const t = useTranslations('home.marks');
  const tFields = useSchoolTexts('fields');
  const who = tFields(isFamily ? 'child' : 'student');
  return (
    <Panel title={t('title')} link={{ label: t('view'), href: '/notes' }}>
      {grades.length === 0 ? (
        <NothingYet>{t('none')}</NothingYet>
      ) : (
        <div role="table" aria-label={t('title')}>
          <div
            role="row"
            className={cn(
              COLUMNS,
              'rounded-md bg-sunken px-3 py-2 text-sm font-semibold text-muted-foreground max-sm:sr-only',
            )}
          >
            {[who, tFields('subject'), t('mark'), tFields('date')].map((column) => (
              <div key={column} role="columnheader">
                {column}
              </div>
            ))}
          </div>
          {grades.map((grade, index) => (
            <Grade key={index} {...grade} />
          ))}
        </div>
      )}
    </Panel>
  );
}

function Grade({ studentName, subject, score, maxScore, date }: DashboardRecentGrade) {
  const outOf20 = maxScore > 0 ? (score / maxScore) * OUT_OF : null;
  return (
    <div
      role="row"
      className={cn(
        COLUMNS,
        'items-center border-b border-hairline py-3 text-sm text-foreground last:border-b-0 sm:px-3',
      )}
    >
      <div role="cell" className="break-words">
        {studentName}
      </div>
      <div role="cell" className="break-words text-muted-foreground max-sm:row-start-2">
        {subject}
      </div>
      <div role="cell" className="max-sm:text-end">
        <GradeInInk className="text-base" value={outOf20} outOf={OUT_OF} />
      </div>
      {/* Already written by the API: reading it again as a date breaks on Safari. */}
      <div role="cell" className="tabular-nums text-muted-foreground">
        {date}
      </div>
    </div>
  );
}
