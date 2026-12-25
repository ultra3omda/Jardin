'use client';

import { useState } from 'react';

import { Tabs } from '@/components/ui/tabs';
import type { UnpaidFilter } from '@/lib/api/fees';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { EVERY_FEE, FeeFilters } from '../_components/fee-filters';
import { FeePage } from '../_components/fee-page';
import { News, type NewsLine } from './news';
import { UnpaidList } from './unpaid-list';

/** G2 — What families still owe: to invoice, to collect, or to remind them of. */
export function UnpaidClient() {
  const t = useSchoolTexts('unpaid');
  return (
    <FeePage title={t('title')} intro={t('intro')} refusal={t('onlySchool')}>
      <Unpaid />
    </FeePage>
  );
}

function Unpaid() {
  const t = useSchoolTexts('unpaid');
  const [when, setWhen] = useState<UnpaidFilter['when']>('late');
  const [filter, setFilter] = useState(EVERY_FEE);
  const [news, setNews] = useState<readonly NewsLine[]>([]);
  const isNarrowed = Object.values(filter).some(Boolean);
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
          <FeeFilters
            filter={filter}
            onChange={(changes) => setFilter({ ...filter, ...changes })}
          />
        </div>
        <News news={news} onClose={() => setNews([])} />
        <UnpaidList
          // Another list: what was chosen in the one before is not in it.
          key={[when, ...Object.values(filter)].join()}
          filter={{ when, ...filter }}
          onShowAll={isNarrowed ? () => setFilter(EVERY_FEE) : undefined}
          onNews={setNews}
        />
      </div>
    </Tabs>
  );
}
