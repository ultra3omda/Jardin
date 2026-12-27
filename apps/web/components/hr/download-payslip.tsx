'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { useDownloadPdf } from '@/lib/api/bulletins';
import { payslipPdfPath, type Payslip } from '@/lib/api/hr';

import { useWhose } from './payslip-text';

/** The API prints a payslip in this language, whoever reads it. */
const PDF_LANGUAGE = 'fr';

/** The button that saves a payslip as a PDF to print, and what to say when it does not come. */
export function useDownloadPayslip(payslip: Payslip) {
  const t = useTranslations('hr.payslips');
  const tCommon = useTranslations('common');
  const name = t('fileName', useWhose(payslip));
  const download = useDownloadPdf();
  const noteId = useId();
  const isInOtherLanguage = useLocale() !== PDF_LANGUAGE;
  return {
    button: (
      <>
        {isInOtherLanguage && (
          <p id={noteId} className="me-auto self-center text-sm text-muted-foreground">
            {t('pdfInFrench')}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          aria-describedby={isInOtherLanguage ? noteId : undefined}
          disabled={download.isPending}
          onClick={() => download.mutate({ path: payslipPdfPath(payslip.id), name })}
        >
          {tCommon(download.isPending ? 'preparing' : 'downloadPdf')}
        </Button>
      </>
    ),
    failure: <NotSaved what={tCommon('pdfNotDownloaded')} error={download.error} />,
  };
}
