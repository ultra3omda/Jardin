import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, colors, fonts } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { ApiError } from '@/lib/api/client';
import { canOpenContract, openContractPdf } from '@/lib/api/commercial';

/** The last contract signed by a school: a file that opens in a browser only, for now. */
export function SignedContract({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation();
  const opening = useMutation({ mutationFn: openContractPdf });

  if (!canOpenContract()) {
    return (
      <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.muted }}>
        {t('sales.one.contractOnWebsite')}
      </Text>
    );
  }

  const { error } = opening;
  const isMissing = error instanceof ApiError && error.code === 'CONTRACT_NOT_FOUND';
  return (
    <View style={{ gap: 12 }}>
      <Button
        label={t('sales.one.openContract')}
        variant="secondary"
        onPress={() => opening.mutate(organizationId)}
        loading={opening.isPending}
      />
      {error ? (
        <Notice tone="error" text={isMissing ? t('sales.one.noContract') : error.message} />
      ) : null}
    </View>
  );
}
