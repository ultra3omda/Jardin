'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

import { SimulationWindow } from './simulation-window';

/** Under the payslips, and apart from them: what is worked out here becomes none of them. */
export function PaySimulator() {
  const t = useTranslations('paySimulation');
  const [isOpen, setOpen] = useState(false);
  return (
    <section
      aria-labelledby="pay-simulator"
      className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-lg border border-hairline bg-card p-5"
    >
      <div className="min-w-0 max-w-[36rem] flex-1 basis-64 space-y-1">
        <h2 id="pay-simulator" className="text-lg font-semibold text-foreground">
          {t('title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('text')}</p>
      </div>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {t('open')}
      </Button>
      {isOpen && <SimulationWindow onClose={() => setOpen(false)} />}
    </section>
  );
}
