import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ConfirmDialog, Text, semantic } from '@klasso/ui-mobile';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Identity } from '@/components/profile/identity';
import { SchoolBlock } from '@/components/profile/school-block';
import { SecuritySections } from '@/components/profile/security-sections';
import { LegalLinks } from '@/components/ui/legal-links';
import { PaperSection } from '@/components/ui/paper-section';
import { logout } from '@/lib/api/auth';
import { useAuthStore } from '@/lib/auth/store';

const PAGE_MARGIN = 16;

export default function ProfileScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // `Alert.alert` is a no-op on react-native-web (our deployed target), hence
  // the cross-platform ConfirmDialog. No navigation here: SessionGate opens the
  // login as soon as the session is closed.
  async function confirmLogout() {
    setLoggingOut(true);
    await logout();
  }

  // Always set here (see SessionGate). SUPER_ADMIN / COMMERCIAL have no tenant —
  // the establishment section is simply hidden for them.
  if (!user) return null;

  const appVersion = Constants.expoConfig?.version ?? '—';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{
        padding: PAGE_MARGIN,
        paddingTop: insets.top + PAGE_MARGIN,
        paddingBottom: 32,
      }}
    >
      <View style={{ gap: 24 }}>
        <Identity user={user} school={tenant} />

        <PaperSection title={t('profile.account')}>
          <Detail label={t('profile.email')} value={user.email} />
          <Detail label={t('profile.firstName')} value={user.firstName} />
          <Detail label={t('profile.lastName')} value={user.lastName} />
        </PaperSection>

        {tenant ? (
          <PaperSection title={t('profile.school')}>
            <SchoolBlock school={tenant} />
          </PaperSection>
        ) : null}

        <PaperSection title={t('profile.language')}>
          <LanguageSwitcher />
        </PaperSection>

        <SecuritySections />

        <View style={{ gap: 12, paddingTop: 8 }}>
          <Button
            label={t('shell.signOut')}
            variant="secondary"
            onPress={() => setConfirmOpen(true)}
          />
          <LegalLinks />
          <Text variant="hint" tone="muted" style={{ textAlign: 'center' }}>
            {t('profile.version', { version: appVersion })}
          </Text>
        </View>
      </View>

      <ConfirmDialog
        visible={confirmOpen}
        title={t('profile.signOutTitle')}
        message={t('profile.signOutQuestion')}
        confirmLabel={t('shell.signOut')}
        destructive
        loading={loggingOut}
        onConfirm={confirmLogout}
        onCancel={() => setConfirmOpen(false)}
      />
    </ScrollView>
  );
}

/** One thing the school knows of the account: what it is, then what it holds. */
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text variant="hint" tone="muted">
        {label}
      </Text>
      <Text selectable>{value}</Text>
    </View>
  );
}
