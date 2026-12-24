import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Platform, Text, View } from 'react-native';

import { Button, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { downloadPayslip, usePayslip, type Payslip } from '@/lib/api/hr';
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

/**
 * Saves the payslip as a PDF to print. Only the web build can keep a file: the phone app has nowhere
 * to put one yet.
 */
export function DownloadPayslip({ payslip }: { payslip: Payslip }) {
  const name = `Fiche de paie ${monthText(payslip.period)} ${payslip.employeeName}.pdf`;
  const download = useMutation({ mutationFn: () => downloadPayslip(payslip.id, name) });
  if (Platform.OS !== 'web') {
    return (
      <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
        Pour l&apos;imprimer, téléchargez-la depuis le site web.
      </Text>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <NotDone what="La fiche n'est pas téléchargée." error={download.error} />
      <Button
        label="Télécharger"
        variant="secondary"
        onPress={() => download.mutate()}
        loading={download.isPending}
      />
    </View>
  );
}
