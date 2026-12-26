import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RADIUS_PX } from '@ecole-saas/shared';
import { Button, Tap, Text, semantic, useTheme } from '@klasso/ui-mobile';
import { Film } from '@/components/ui/film';
import { TextLink } from '@/components/ui/text-link';
import { saveWelcomeSeen } from '@/lib/auth/secure-storage';
import type { FilmName } from '@/lib/illustrations';

/** What Klasso does, in three films: the day of a child, the messages, the invoices. */
const SLIDES = [
  { key: 'day', film: 'accueil-journee' },
  { key: 'messages', film: 'accueil-messages' },
  { key: 'invoices', film: 'accueil-factures' },
] as const satisfies readonly { key: string; film: FilmName }[];

/** Widest a film is shown, in points: beyond, a tablet would stretch it. */
const WIDEST_FILM = 360;
/** Width over height of the films. */
const FILM_SHAPE = 3 / 4;
/** Room for a title on two lines and a text on three, in points: more when the phone writes larger. */
const TEXT_HEIGHT = 148;
const DOT_SIDE = 8;
const CURRENT_DOT_WIDTH = 22;

/** The first steps: shown once, the first time the app is opened on a phone. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  async function leave() {
    // A phone that cannot write it down shows the first steps once more: nobody is kept here.
    await saveWelcomeSeen().catch(() => undefined);
    router.replace('/(auth)/login');
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: semantic.page,
        paddingTop: insets.top + 8,
        paddingBottom: insets.bottom + 20,
        paddingHorizontal: 24,
      }}
    >
      <View style={{ minHeight: 40, flexDirection: 'row', justifyContent: 'flex-end' }}>
        {isLast ? null : <TextLink label={t('welcome.skip')} onPress={() => void leave()} />}
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 }}>
        <View
          style={{
            width: '100%',
            maxWidth: WIDEST_FILM,
            maxHeight: '100%',
            aspectRatio: FILM_SHAPE,
            borderRadius: RADIUS_PX.floating,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: semantic.hairline,
            backgroundColor: semantic.card,
          }}
        >
          {/* One film at a time: the next one starts from its first frame. */}
          <Film
            key={slide.film}
            name={slide.film}
            pauseLabel={t('welcome.pause')}
            playLabel={t('welcome.play')}
          />
        </View>
      </View>

      {/* As tall as the longest text, so that the film does not move from one step to the next. */}
      <View style={{ gap: 8, paddingTop: 12, minHeight: TEXT_HEIGHT }}>
        <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
          {t(`welcome.slides.${slide.key}.title`)}
        </Text>
        <Text tone="muted" style={{ textAlign: 'center' }}>
          {t(`welcome.slides.${slide.key}.text`)}
        </Text>
      </View>

      <Dots step={step} onChoose={setStep} />
      <Button
        label={isLast ? t('welcome.start') : t('welcome.next')}
        onPress={() => (isLast ? void leave() : setStep(step + 1))}
      />
    </View>
  );
}

/** Where the person is among the films, and a way to any of them. */
function Dots({ step, onChoose }: { step: number; onChoose: (step: number) => void }) {
  const { t } = useTranslation();
  const { primary } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
      {SLIDES.map(({ key }, index) => (
        <Tap
          key={key}
          accessibilityLabel={t('welcome.step', { step: index + 1, total: SLIDES.length })}
          accessibilityState={{ selected: index === step }}
          onPress={() => onChoose(index)}
          tint="none"
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <View
            style={{
              width: index === step ? CURRENT_DOT_WIDTH : DOT_SIDE,
              height: DOT_SIDE,
              borderRadius: DOT_SIDE / 2,
              backgroundColor: index === step ? primary : semantic.control,
            }}
          />
        </Tap>
      ))}
    </View>
  );
}
