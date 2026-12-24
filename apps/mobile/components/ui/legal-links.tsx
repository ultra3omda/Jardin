import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { siteUrl } from '@/lib/web-site';
import { TextLink } from './text-link';

/** The privacy policy and the terms, which the stores require inside the app. */
export function LegalLinks() {
  const { t, i18n } = useTranslation();
  const addressOf = (page: string) => siteUrl(`/legal/${page}`, i18n.language);

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
      <TextLink label={t('auth.privacy')} address={addressOf('privacy')} />
      <TextLink label={t('auth.terms')} address={addressOf('terms')} />
    </View>
  );
}
