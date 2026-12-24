'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { useDownloadPdf } from '@/lib/api/bulletins';
import { payslipPdfPath, type Payslip } from '@/lib/api/hr';

import { useMonths } from './payslip-text';

/** The API prints a payslip in this language, whoever reads it. */
const PDF_LANGUAGE = 'fr';

/** The button that saves a payslip as a PDF to print, and what to say when it does not come. */
export function useDownloadPayslip({ id, period, employeeName }: Payslip) {
  const t = useTranslations('hr.payslips');
  const tCommon = useTranslations('common');
  const { monthText } = useMonths();
  const download = useDownloadPdf();
  const noteId = useId();
  const isInOtherLanguage = useLocale() !== PDF_LANGUAGE;
  const name = t('fileName', { month: monthText(period), name: employeeName });
  return {
    button: (
      <>
        {isInOtherLanguage && (
          <p id={noteId} className="me-auto self-center text-sm text-ink-500">
            {t('pdfInFrench')}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          aria-describedby={isInOtherLanguage ? noteId : undefined}
          disabled={download.isPending}
          onClick={() => download.mutate({ path: payslipPdfPath(id), name })}
        >
          {tCommon(download.isPending ? 'preparing' : 'downloadPdf')}
        </Button>
      </>
    ),
    failure: <NotSaved what={tCommon('pdfNotDownloaded')} error={download.error} />,
  };
}
