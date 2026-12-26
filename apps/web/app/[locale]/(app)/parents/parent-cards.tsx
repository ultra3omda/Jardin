'use client';

import { matchesSearch } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { memo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '@/components/ui/button';
import type { ParentAccount } from '@/lib/api/parents';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { shownAddress } from '@/lib/validation/account-address';

import { ParentCard } from './parent-card';
import type { ParentQuestion } from './parent-dialogs';

/** Drawn all at once, 1,500 parents held each key back: up to two seconds on a slow computer. */
const CARDS_AT_ONCE = 60;

interface Props {
  parents: readonly ParentAccount[];
  searched: string;
  canManage: boolean;
  onAsk: (question: ParentQuestion) => void;
}

/** By name, by address or by phone. */
function searchParents(parents: readonly ParentAccount[], searched: string): ParentAccount[] {
  return parents.filter(({ firstName, lastName, email, phone }) =>
    matchesSearch(`${firstName} ${lastName} ${shownAddress(email)} ${phone ?? ''}`, searched),
  );
}

/**
 * The first parents found, and a button for the next ones. The page is drawn for every key;
 * its cards only when what is looked for changes.
 */
export const ParentCards = memo(function ParentCards({
  parents,
  searched,
  canManage,
  onAsk,
}: Props) {
  const t = useSchoolTexts('parents');
  const tCommon = useTranslations('common');
  const list = useRef<HTMLUListElement>(null);
  const [count, setCount] = useState(CARDS_AT_ONCE);
  const found = searchParents(parents, searched);

  function showNext() {
    flushSync(() => setCount(count + CARDS_AT_ONCE));
    // The button is further down, or gone: the reading goes on at the first of the new cards.
    list.current?.querySelectorAll('li')[count]?.focus();
  }

  if (found.length === 0) {
    return (
      <p className="text-base text-muted-foreground">
        {t('noneNamed', { text: searched })} {tCommon('checkSpelling')}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <ul
        ref={list}
        aria-label={t('title')}
        className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card"
      >
        {found.slice(0, count).map((parent) => (
          <ParentCard key={parent.id} parent={parent} canManage={canManage} onAsk={onAsk} />
        ))}
      </ul>
      {found.length > count && (
        <div className="flex flex-col items-center gap-2 text-sm">
          <p className="tabular-nums text-muted-foreground">
            {tCommon('shownOf', { shown: count, total: found.length })}
          </p>
          <Button type="button" variant="outline" onClick={showNext}>
            {t('next')}
          </Button>
        </div>
      )}
    </div>
  );
});
