'use client';

import { useState } from 'react';

import { StudentPicker } from '@/components/pickers/student-picker';
import { Tabs } from '@/components/ui/tabs';
import type { UnpaidFilter } from '@/lib/api/fees';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { EVERY_FEE, FeeFilters } from '../_components/fee-filters';
import { FeePage } from '../_components/fee-page';
import { News, type NewsLine } from './news';
import { UnpaidList } from './unpaid-list';

const EVERYBODY = { ...EVERY_FEE, studentId: '' };

/** What the page opens on. */
interface Props extends Pick<UnpaidFilter, 'when'> {
  /** Empty for everybody. */
  studentId: string;
}

/** G2 — What families still owe: to invoice, to collect, or to remind them of. */
export function UnpaidClient(first: Props) {
  const t = useSchoolTexts('unpaid');
  return (
    <FeePage title={t('title')} intro={t('intro')} refusal={t('onlySchool')}>
      <Unpaid {...first} />
    </FeePage>
  );
}

function Unpaid({ studentId, when: firstWhen }: Props) {
  const t = useSchoolTexts('unpaid');
  const tField = useSchoolTexts('fields');
  const [when, setWhen] = useState(firstWhen);
  const [filter, setFilter] = useState({ ...EVERYBODY, studentId });
  const [news, setNews] = useState<readonly NewsLine[]>([]);
  const isNarrowed = Object.values(filter).some(Boolean);
  const narrow = (changes: Partial<typeof filter>) => setFilter({ ...filter, ...changes });
  return (
    <Tabs
      label={t('when')}
      tabs={[
        { id: 'late', label: t('late') },
        { id: 'upcoming', label: t('upcoming') },
      ]}
      active={when}
      onChange={(tab) => setWhen(tab === 'upcoming' ? 'upcoming' : 'late')}
    >
      <div className="space-y-4 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <StudentPicker
              aria-label={tField('student')}
              value={filter.studentId}
              onChange={(chosen) => narrow({ studentId: chosen })}
            />
          </div>
          <FeeFilters filter={filter} onChange={narrow} />
        </div>
        <News news={news} onClose={() => setNews([])} />
        <UnpaidList
          // Another list: what was chosen in the one before is not in it.
          key={[when, ...Object.values(filter)].join()}
          filter={{ when, ...filter }}
          onShowAll={isNarrowed ? () => setFilter(EVERYBODY) : undefined}
          onNews={setNews}
        />
      </div>
    </Tabs>
  );
}
