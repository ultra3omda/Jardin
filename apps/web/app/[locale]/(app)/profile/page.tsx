'use client';

import { useTranslations } from 'next-intl';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DevicesCard } from './devices-card';
import { IdentityCard } from './identity-card';
import { OwnDataCard } from './own-data-card';
import { PasswordCard } from './password-card';
import { PreferencesCard } from './preferences-card';

export default function ProfilePage() {
  const t = useTranslations('profile');
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  if (!accessToken || !user) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('intro')}</p>
      </header>

      <IdentityCard user={user} />
      <PasswordCard accessToken={accessToken} />
      <PreferencesCard accessToken={accessToken} />
      <DevicesCard accessToken={accessToken} />
      <OwnDataCard accessToken={accessToken} role={user.role} />
    </div>
  );
}
