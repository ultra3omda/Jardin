'use client';

import { useTranslations } from 'next-intl';

import { TillGap } from '@/components/till/till-gap';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { Link } from '@/i18n/routing';
import type { Closure } from '@/lib/api/cash-register';
import { useFormats } from '@/lib/i18n/use-formats';

/** How the count compares, once the till is closed. */
export function TillClosed({ closure, onClose }: { closure: Closure; onClose: () => void }) {
  const t = useTranslations('caisse');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const { id, expectedAmount, countedAmount, variance } = closure;

  return (
    <Modal open size="sm" title={t('closed')} onClose={onClose}>
      <dl className="space-y-2 text-sm">
        {expectedAmount !== null && <Sum label={t('expected')} value={money(expectedAmount)} />}
        {countedAmount !== null && <Sum label={t('counted')} value={money(countedAmount)} />}
        <div className="flex justify-between gap-3 border-t pt-2">
          <dt>{t('difference')}</dt>
          <dd>
            <TillGap variance={variance} />
          </dd>
        </div>
      </dl>
      <ModalActions>
        <Button asChild variant="outline">
          <Link href={`/caisse/closures/${id}`}>{t('seeClosure')}</Link>
        </Button>
        <Button type="button" onClick={onClose}>
          {tCommon('close')}
        </Button>
      </ModalActions>
    </Modal>
  );
}

function Sum({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums text-navy-900">{value}</dd>
    </div>
  );
}
