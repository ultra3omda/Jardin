'use client';

import { useTranslations } from 'next-intl';

import { GradeInInk } from '@/components/grades/grade-in-ink';
import type { DashboardRecentGrade } from '@/lib/api/dashboard';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { NothingYet, Panel } from './panel';

/** The scale on which marks are compared, whatever each test was marked out of. */
const OUT_OF = 20;
const COLUMNS = 'grid grid-cols-[1fr_1.5fr_0.6fr_0.7fr] gap-2';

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
            className={`${COLUMNS} rounded-md bg-sunken px-3 py-2 text-sm font-semibold text-muted-foreground`}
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
      className={`${COLUMNS} items-center border-b border-hairline px-3 py-3 text-sm text-foreground`}
    >
      <div role="cell" className="break-words">
        {studentName}
      </div>
      <div role="cell" className="break-words text-muted-foreground">
        {subject}
      </div>
      <div role="cell">
        <GradeInInk className="text-base" value={outOf20} outOf={OUT_OF} />
      </div>
      {/* Already written by the API: reading it again as a date breaks on Safari. */}
      <div role="cell" className="tabular-nums text-muted-foreground">
        {date}
      </div>
    </div>
  );
}
