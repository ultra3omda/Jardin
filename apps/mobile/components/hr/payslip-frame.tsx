import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button, ErrorState, Skeleton, radius } from '@klasso/ui-mobile';
import { savesDocuments } from '@/lib/api/documents';
import { openPayslipPdf, usePayslip, type Payslip } from '@/lib/api/hr';
import { NotDone } from '@/components/ui/not-done';
import { monthText } from './texts';

/** Room for the payslip that is on its way, so that the sheet does not jump. */
const LOADING_HEIGHT = 320;

interface PayslipFrameProps {
  id: string;
  children: (payslip: Payslip) => ReactNode;
}

/** Loads one payslip, says so when it does not come, then leaves the place to it. */
export function PayslipFrame({ id, children }: PayslipFrameProps) {
  const { data, isError, refetch } = usePayslip(id);
  if (data) return children(data);
  if (isError) {
    return (
      <ErrorState
        message="Impossible de charger cette fiche de paie."
        onRetry={() => void refetch()}
      />
    );
  }
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Chargement de la fiche de paie">
      <Skeleton height={LOADING_HEIGHT} radius={radius.lg} />
    </View>
  );
}

/** The payslip as a PDF to print: a computer saves it, a phone shows it in its browser. */
export function DownloadPayslip({ payslip }: { payslip: Payslip }) {
  const name = `Fiche de paie ${monthText(payslip.period)} ${payslip.employeeName}`;
  const opening = useMutation({ mutationFn: () => openPayslipPdf(payslip.id, name) });
  const isSaved = savesDocuments();
  return (
    <View style={{ gap: 8 }}>
      <NotDone
        what={isSaved ? "La fiche n'est pas téléchargée." : "La fiche n'est pas ouverte."}
        error={opening.error}
      />
      <Button
        label={isSaved ? 'Télécharger' : 'Ouvrir le PDF'}
        variant="secondary"
        onPress={() => opening.mutate()}
        loading={opening.isPending}
      />
    </View>
  );
}
