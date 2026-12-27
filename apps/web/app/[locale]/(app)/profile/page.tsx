'use client';

import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DevicesCard } from './devices-card';
import { IdentityCard } from './identity-card';
import { OwnDataCard } from './own-data-card';
import { PasswordCard } from './password-card';
import { PreferencesCard } from './preferences-card';
import { ProfileSection } from './profile-section';
import { WhoIAm } from './who-i-am';

/**
 * One column, sections on the paper, in the order of the mobile app: me, my details and my
 * language, notifications, security, my data, and what cannot be undone last.
 */
export default function ProfilePage() {
  const t = useTranslations('profile');
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  if (!accessToken || !user) return null;

  return (
    <div className="max-w-[40rem] space-y-8">
      <PageHeader title={t('title')} description={t('intro')} />
      <WhoIAm user={user} />
      <IdentityCard user={user} />
      <PreferencesCard accessToken={accessToken} />
      <ProfileSection title={t('security')}>
        <PasswordCard accessToken={accessToken} />
        <DevicesCard accessToken={accessToken} />
      </ProfileSection>
      <OwnDataCard accessToken={accessToken} role={user.role} />
    </div>
  );
}
