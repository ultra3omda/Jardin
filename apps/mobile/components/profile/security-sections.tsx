import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ViewStyle } from 'react-native';

import { Button, Tap, Text, semantic, statusColors } from '@klasso/ui-mobile';
import { PaperSection } from '@/components/ui/paper-section';
import { CloseAccountSheet } from './close-account-sheet';
import { PasswordSheet } from './password-sheet';

/** Outlined in red, never filled: it removes, and it is not what the page expects. */
const OUTLINED: ViewStyle = {
  minHeight: TOUCH_TARGET_PX.mobile,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 11,
  paddingHorizontal: 16,
  borderWidth: 1,
  borderRadius: RADIUS_PX.control,
  borderColor: statusColors.negative.fg,
};

/** The password, then the way to put an end to the account: the stores ask to find it in the app. */
export function SecuritySections() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<'password' | 'closing' | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <PaperSection title={t('profile.security')}>
        <Button
          label={t('profile.password.change')}
          variant="secondary"
          onPress={() => setOpen('password')}
        />
      </PaperSection>
      <PaperSection title={t('profile.sensitive')} help={t('profile.sensitiveHelp')}>
        <Tap
          onPress={() => setOpen('closing')}
          // The hand is warned as the question opens (MASTER.md § 8).
          feedback="warning"
          tint="none"
          style={({ pressed }) => [
            OUTLINED,
            { backgroundColor: pressed ? statusColors.negative.bg : semantic.card },
          ]}
        >
          <Text variant="button" tone="negative">
            {t('profile.closing.confirm')}
          </Text>
        </Tap>
      </PaperSection>
      {open === 'password' ? <PasswordSheet onClose={close} /> : null}
      {open === 'closing' ? <CloseAccountSheet onClose={close} /> : null}
    </>
  );
}
