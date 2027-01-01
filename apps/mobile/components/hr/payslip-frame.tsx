import { useIsMutating, useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ErrorState, Skeleton, Text } from '@klasso/ui-mobile';
import { savesDocuments } from '@/lib/api/documents';
import { HR_KEY, openPayslipPdf, usePayslip, type Payslip } from '@/lib/api/hr';
import { NotDone } from '@/components/ui/not-done';
import { currentLanguage } from '@/lib/i18n';
import { monthText } from './texts';

/** The name of the requests that change a payslip: its sheet waits for their answers. */
export const PAYSLIP_CHANGE = [...HR_KEY, 'payslips', 'change'] as const;

/** Whether one of them is on its way: nothing else is asked of the payslip until it is answered. */
export const usePayslipChanging = (): boolean => useIsMutating({ mutationKey: PAYSLIP_CHANGE }) > 0;

/** The API prints a payslip in this language, whoever reads it. */
const PDF_LANGUAGE = 'fr';

/** Room for the payslip that is on its way, so that the sheet does not jump. */
const LOADING_HEIGHT = 320;

interface PayslipFrameProps {
  id: string;
  children: (payslip: Payslip) => ReactNode;
}

/** Loads one payslip, says so when it does not come, then leaves the place to it. */
export function PayslipFrame({ id, children }: PayslipFrameProps) {
  const { t } = useTranslation();
  const { data, isError, refetch } = usePayslip(id);
  if (data) return children(data);
  if (isError) {
    return <ErrorState message={t('hr.payslips.oneNotLoaded')} onRetry={() => void refetch()} />;
  }
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={t('hr.payslips.loading')}>
      <Skeleton height={LOADING_HEIGHT} shape="block" />
    </View>
  );
}

/** The payslip as a PDF to print: a computer saves it, a phone shows it in its browser. */
export function DownloadPayslip({ payslip }: { payslip: Payslip }) {
  const { t } = useTranslation();
  const { id, period, employeeName } = payslip;
  const name = t('hr.payslips.fileName', { month: monthText(period), name: employeeName });
  const opening = useMutation({ mutationFn: () => openPayslipPdf(id, name) });
  const isSaved = savesDocuments();
  return (
    <View style={{ gap: 8 }}>
      {currentLanguage() === PDF_LANGUAGE ? null : (
        <Text variant="hint" tone="muted">
          {t('hr.payslips.pdfInFrench')}
        </Text>
      )}
      <NotDone
        what={t(isSaved ? 'hr.payslips.notDownloaded' : 'hr.payslips.notOpened')}
        error={opening.error}
      />
      <Button
        label={t(isSaved ? 'hr.payslips.downloadPdf' : 'hr.payslips.openPdf')}
        variant="secondary"
        onPress={() => opening.mutate()}
        loading={opening.isPending}
      />
    </View>
  );
}
