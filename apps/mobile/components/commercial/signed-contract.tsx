import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Notice } from '@klasso/ui-mobile';
import { ApiError } from '@/lib/api/client';
import { openContractPdf } from '@/lib/api/commercial';

/** The last contract signed by a school, which the browser shows. */
export function SignedContract({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation();
  const opening = useMutation({ mutationFn: openContractPdf });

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
        <Notice role="negative" accessibilityRole="alert">
          {isMissing ? t('sales.one.noContract') : error.message}
        </Notice>
      ) : null}
    </View>
  );
}
