import type { DashboardRecentGrade } from '@/lib/api/dashboard';
import { averageText } from '@/lib/grades/score-input';

import { NothingYet, Panel } from './panel';

/** The scale on which marks are compared, whatever each test was marked out of. */
const OUT_OF = 20;
const COLUMNS = 'grid grid-cols-[1fr_1.5fr_0.6fr_0.7fr] gap-2';

interface Props {
  grades: DashboardRecentGrade[];
  /** Who the marks are given to: `Élève`, or `Enfant` for a parent. */
  who: string;
}

/** The last marks of this school year. */
export function NotesPanel({ grades, who }: Props) {
  return (
    <Panel title="Dernières notes" link={{ label: 'Voir tout', href: '/notes' }}>
      {grades.length === 0 ? (
        <NothingYet>Aucune note cette année. Les dernières saisies apparaîtront ici.</NothingYet>
      ) : (
        <div role="table" aria-label="Dernières notes">
          <div
            role="row"
            className={`${COLUMNS} border-b border-slate-100 pb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500`}
          >
            {[who, 'Matière', 'Note', 'Date'].map((column) => (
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
    <div role="row" className={`${COLUMNS} border-b border-slate-50 py-3 text-sm text-ink-900`}>
      <div role="cell">{studentName}</div>
      <div role="cell" className="text-ink-500">
        {subject}
      </div>
      <div role="cell">
        <span className="inline-flex rounded-full bg-ambre-100 px-2.5 py-0.5 text-xs font-semibold text-ambre-700">
          {averageText(outOf20)}/{OUT_OF}
        </span>
      </div>
      {/* Already written by the API: reading it again as a date breaks on Safari. */}
      <div role="cell" className="text-xs text-ink-500">
        {date}
      </div>
    </div>
  );
}
