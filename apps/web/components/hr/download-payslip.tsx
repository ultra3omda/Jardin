'use client';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { useDownloadPdf } from '@/lib/api/bulletins';
import { payslipPdfPath, type Payslip } from '@/lib/api/hr';

import { monthText } from './payslip-text';

/** The button that saves a payslip as a PDF to print, and what to say when it does not come. */
export function useDownloadPayslip({ id, period, employeeName }: Payslip) {
  const download = useDownloadPdf();
  const name = `Fiche de paie ${monthText(period)} ${employeeName}`;
  return {
    button: (
      <Button
        type="button"
        variant="outline"
        disabled={download.isPending}
        onClick={() => download.mutate({ path: payslipPdfPath(id), name })}
      >
        {download.isPending ? 'Veuillez patienter…' : 'Télécharger'}
      </Button>
    ),
    failure: <NotSaved what="La fiche n’est pas téléchargée." error={download.error} />,
  };
}
