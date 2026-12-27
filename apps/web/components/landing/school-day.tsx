import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Illustration } from '@/components/ui/illustration';
import type { SceneName } from '@/lib/illustrations/catalogue';
import type { CaptureName } from '@/lib/illustrations/captures';
import { cn } from '@/lib/utils';

import { Section } from './atoms/section';
import { ComputerCapture, PhoneCapture } from './capture';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

type Moment = 'morning' | 'office' | 'evening';

const PHONE_WIDTH = 224;
const SCENE_WIDTH = 640;
/** The screen of the direction takes three fifths of a wide page, and all of a phone. */
const COMPUTER_WIDTH = 800;
const COMPUTER_SIZES = '(min-width: 1024px) 60vw, 100vw';
const SCENE_SIZES = '(min-width: 1024px) 50vw, 100vw';

/** One day, from the morning to the evening: who uses Klasso, and the very screen they have. */
export function SchoolDay() {
  const t = useTranslations('landing.day');
  return (
    <Section id="day" alt>
      <h2 className={SECTION_TITLE}>{t('title')}</h2>
      <p className={cn(SECTION_INTRO, 'max-w-2xl')}>{t('subtitle')}</p>

      <div className="mt-14 space-y-20 lg:space-y-28">
        <MomentRow moment="morning">
          <SceneWithPhone scene="appel-matin" capture="appel" alt={t('moments.morning.capture')} />
        </MomentRow>
        <MomentRow moment="office" isMirrored isWide>
          <ComputerCapture
            name="tableau"
            width={COMPUTER_WIDTH}
            sizes={COMPUTER_SIZES}
            alt={t('moments.office.capture')}
          />
        </MomentRow>
        <MomentRow moment="evening">
          <SceneWithPhone
            scene="soir-parents"
            capture="journee"
            alt={t('moments.evening.capture')}
            isPhoneOnLeft
          />
        </MomentRow>
      </div>
      <p className="mt-14 text-sm text-muted-foreground">{t('note')}</p>
    </Section>
  );
}

interface MomentRowProps {
  moment: Moment;
  children: ReactNode;
  /** The picture comes first on a wide screen; on a phone the words always do. */
  isMirrored?: boolean;
  isWide?: boolean;
}

function MomentRow({ moment, children, isMirrored = false, isWide = false }: MomentRowProps) {
  const t = useTranslations(`landing.day.moments.${moment}`);
  return (
    <article
      className={cn(
        'grid items-center gap-8 lg:gap-16',
        isWide ? 'lg:grid-cols-[3fr_2fr]' : 'lg:grid-cols-[2fr_3fr]',
      )}
    >
      <div className={cn(isMirrored && 'lg:order-2')}>
        <h3 className="text-balance text-2xl font-semibold leading-snug text-foreground">
          {t('title')}
        </h3>
        <p className="mt-4 max-w-prose text-lg leading-relaxed text-muted-foreground">
          {t('text')}
        </p>
      </div>
      <div className={cn(isMirrored && 'lg:order-1')}>{children}</div>
    </article>
  );
}

interface SceneWithPhoneProps {
  scene: SceneName;
  capture: CaptureName;
  alt: string;
  /** The side of the picture where the phone hides nobody, whatever the language. */
  isPhoneOnLeft?: boolean;
}

/** Where the person is, and the phone they hold, on the edge of the picture: it hides nobody. */
function SceneWithPhone({ scene, capture, alt, isPhoneOnLeft = false }: SceneWithPhoneProps) {
  return (
    <div dir={isPhoneOnLeft ? 'rtl' : 'ltr'} className="relative pb-12 sm:pb-16">
      <Illustration
        name={scene}
        width={SCENE_WIDTH}
        sizes={SCENE_SIZES}
        className="aspect-[4/3] w-[78%] rounded-2xl object-cover sm:w-[84%]"
      />
      <PhoneCapture
        name={capture}
        width={PHONE_WIDTH}
        alt={alt}
        className="absolute bottom-0 end-0 w-[36%] sm:w-[30%]"
      />
    </div>
  );
}
