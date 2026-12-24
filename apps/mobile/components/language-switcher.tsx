import { languageName } from '@ecole-saas/shared';
import { useMutation } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { Choice, colors, fonts, radius, useTheme } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { TextLink } from '@/components/ui/text-link';
import { saveAccountLanguage } from '@/lib/api/auth';
import { useAuthStore } from '@/lib/auth/store';
import { LANGUAGES, currentLanguage, type AppLanguage } from '@/lib/i18n';
import { changeLanguage } from '@/lib/i18n/change-language';

/**
 * In-app language picker (fr / en / es / ar). Switching updates the UI text
 * immediately; for Arabic the RTL layout fully flips only after an app restart,
 * so we prompt the user when the direction changes. The e-mails and the
 * notifications follow, in the language of the account.
 */
export function LanguageSwitcher() {
  const saving = useMutation({ mutationFn: saveAccountLanguage });

  async function choose(code: AppLanguage) {
    if (code === currentLanguage()) return;
    await changeLanguage(code);
    saving.mutate(code);
  }

  return (
    <View style={{ gap: 8 }}>
      <Languages onChoose={(code) => void choose(code)} />
      {saving.isPending ? null : (
        <MailsElsewhere onReceiveSo={() => saving.mutate(currentLanguage())} />
      )}
      <Refusal error={saving.error} />
    </View>
  );
}

/** Says that the e-mails and notifications come in another language than the app. */
function MailsElsewhere({ onReceiveSo }: { onReceiveSo: () => void }) {
  const { t } = useTranslation();
  const theirs = useAuthStore((s) => s.user?.locale);
  const current = currentLanguage();
  if (!theirs || theirs === current) return null;
  return (
    <View>
      <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.ink[700] }}>
        {t('profile.mailsIn', { language: languageName(theirs, current) })}
      </Text>
      <TextLink label={t('profile.receiveSo')} onPress={onReceiveSo} />
    </View>
  );
}

function Languages({ onChoose }: { onChoose: (code: AppLanguage) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const current = currentLanguage();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('profile.language')}
      style={{ gap: 8 }}
    >
      {LANGUAGES.map((lang) => {
        const active = lang.code === current;
        return (
          <Choice
            key={lang.code}
            role="radio"
            isChosen={active}
            onPress={() => onChoose(lang.code)}
            accessibilityLabel={lang.label}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: active ? theme.primary : colors.line,
              backgroundColor: active ? theme.primaryTint : colors.surface,
            }}
          >
            <Text
              style={{
                fontSize: 15,
                fontFamily: fonts.bodySemibold,
                color: active ? theme.primaryText : colors.ink[900],
              }}
            >
              {lang.label}
            </Text>
            {active ? <Ionicons name="checkmark-circle" size={20} color={theme.primary} /> : null}
          </Choice>
        );
      })}
    </View>
  );
}
