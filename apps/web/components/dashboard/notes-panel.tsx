'use client';

import { useTranslations } from 'next-intl';

import type { DashboardRecentGrade } from '@/lib/api/dashboard';
import { useFormats } from '@/lib/i18n/use-formats';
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
            className={`${COLUMNS} border-b border-slate-100 pb-2 text-xs font-semibold text-ink-500`}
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
  const { average } = useFormats();
  const outOf20 = maxScore > 0 ? (score / maxScore) * OUT_OF : null;
  return (
    <div role="row" className={`${COLUMNS} border-b border-slate-50 py-3 text-sm text-ink-900`}>
      <div role="cell">{studentName}</div>
      <div role="cell" className="text-ink-500">
        {subject}
      </div>
      <div role="cell">
        <span className="inline-flex rounded-full bg-ambre-100 px-2.5 py-0.5 text-xs font-semibold text-ambre-700">
          {average(outOf20)}/{OUT_OF}
        </span>
      </div>
      {/* Already written by the API: reading it again as a date breaks on Safari. */}
      <div role="cell" className="text-xs text-ink-500">
        {date}
      </div>
    </div>
  );
}
