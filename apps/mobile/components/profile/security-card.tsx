import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@klasso/ui-mobile';
import { TextLink } from '@/components/ui/text-link';
import { CloseAccountSheet } from './close-account-sheet';
import { PasswordSheet } from './password-sheet';
import { SectionCard } from './section-card';

/** The password, and the way to put an end to the account: the stores ask to find it in the app. */
export function SecurityCard() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<'password' | 'closing' | null>(null);
  const close = () => setOpen(null);
  return (
    <SectionCard icon="lock-closed-outline" title={t('profile.security')}>
      <Button
        label={t('profile.password.change')}
        variant="secondary"
        onPress={() => setOpen('password')}
      />
      <TextLink label={t('profile.closing.confirm')} onPress={() => setOpen('closing')} />
      {open === 'password' ? <PasswordSheet onClose={close} /> : null}
      {open === 'closing' ? <CloseAccountSheet onClose={close} /> : null}
    </SectionCard>
  );
}
