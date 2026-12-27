import { RADIUS_PX, TOUCH_TARGET_PX, languageName } from '@ecole-saas/shared';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Choice, Text, haptic, semantic } from '@klasso/ui-mobile';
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
    haptic('selection');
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
    <View style={{ alignItems: 'flex-start' }}>
      <Text variant="hint">
        {t('profile.mailsIn', { language: languageName(theirs, current) })}
      </Text>
      <TextLink label={t('profile.receiveSo')} onPress={onReceiveSo} />
    </View>
  );
}

/** The track the segments lie in; they go to a second line when the phone writes large. */
const TRACK: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 4,
  padding: 4,
  borderRadius: RADIUS_PX.control,
  backgroundColor: semantic.sunken,
};

const SEGMENT: ViewStyle = {
  flexGrow: 1,
  flexBasis: '22%',
  minHeight: TOUCH_TARGET_PX.mobile,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 8,
  paddingHorizontal: 8,
  borderWidth: 1,
  borderRadius: RADIUS_PX.mark,
};

const NONE = 'transparent';

/** The four languages as segments: the chosen one is lifted on the card, in the colour that acts. */
function Languages({ onChoose }: { onChoose: (code: AppLanguage) => void }) {
  const { t } = useTranslation();
  const current = currentLanguage();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('profile.language')} style={TRACK}>
      {LANGUAGES.map((lang) => {
        const isChosen = lang.code === current;
        return (
          <Choice
            key={lang.code}
            role="radio"
            isChosen={isChosen}
            onPress={() => onChoose(lang.code)}
            accessibilityLabel={lang.label}
            android_ripple={{ color: semantic.card }}
            style={[
              SEGMENT,
              {
                borderColor: isChosen ? semantic.hairline : NONE,
                backgroundColor: isChosen ? semantic.card : NONE,
              },
            ]}
          >
            <Text variant="hintStrong" tone={isChosen ? 'action' : 'muted'}>
              {lang.label}
            </Text>
          </Choice>
        );
      })}
    </View>
  );
}
