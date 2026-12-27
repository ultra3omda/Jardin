import type { ReactNode } from 'react';

import { Illustration } from '@/components/ui/illustration';
import { PageHeader } from '@/components/ui/page-header';
import { PageSignProvider } from '@/components/ui/page-sign';
import type { TenantType, UserRole } from '@/lib/auth/types';
import type { PartOfDay } from '@/lib/dashboard/part-of-day';
import type { SceneName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

/** Width of the picture on a wide screen, in pixels: it covers its three arches. */
const PICTURE_WIDTH = 432;
const PICTURE_SIZES = '(min-width: 1280px) 432px, 360px';

interface Place {
  picture: SceneName;
  /** What a phone keeps of the picture, through its single arch. */
  focus: string;
}

const COURTYARD: Place = { picture: 'activite-sortie', focus: 'max-sm:object-[30%_50%]' };
const PUPILS: Place = { picture: 'cour-mixte', focus: 'max-sm:object-[57%_60%]' };
const WORKSHOP: Place = { picture: 'activite-art', focus: 'max-sm:object-[52%_50%]' };

/**
 * What is seen of the school. Never an adult: they would be taken for the person who is greeted,
 * and Klasso does not know what that person looks like (ADR 0024).
 */
function placeOf(role: UserRole, school: TenantType | null): Place {
  if (role === 'TEACHER') return school === 'KINDERGARTEN' ? WORKSHOP : PUPILS;
  return role === 'PARENT' ? PUPILS : COURTYARD;
}

interface Props {
  title: string;
  description: ReactNode;
  /** The day in a sentence, once it is known. */
  summary: string | null;
  role: UserRole;
  school: TenantType | null;
  partOfDay: PartOfDay;
}

/**
 * The top of the first screen: who is greeted, the day and what it holds, and the courtyard of
 * the school seen through its arches. In the evening, the band and the courtyard take the colours
 * of the night. It is the one band of the back-office: no other page has it.
 */
export function Welcome({ title, description, summary, role, school, partOfDay }: Props) {
  const { picture, focus } = placeOf(role, school);
  const isEvening = partOfDay === 'evening';
  return (
    <div
      className={cn(
        'flex min-h-44 items-stretch justify-between gap-4 overflow-hidden rounded-2xl ps-5 sm:min-h-56 sm:ps-8',
        isEvening ? 'bg-night text-on-night' : 'bg-primary/10 text-foreground',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 py-6">
        {/* The courtyard says where one is: no sign before the greeting. */}
        <PageSignProvider value={null}>
          <PageHeader
            title={title}
            description={description}
            className={cn('[&_p]:text-inherit', isEvening && '[&_h1]:text-inherit')}
          />
        </PageSignProvider>
        {/* Its place is kept while the figures are on their way: the page does not move. */}
        <p className="min-h-6 max-w-prose text-base font-semibold leading-6">{summary}</p>
      </div>
      <div className="relative w-24 shrink-0 self-stretch pe-4 pt-5 sm:w-[19rem] sm:pe-8 sm:pt-6 xl:w-[28rem]">
        <div className="arcade relative h-full">
          <Illustration
            name={picture}
            width={PICTURE_WIDTH}
            sizes={PICTURE_SIZES}
            isEager
            className={cn('absolute inset-0 h-full w-full object-cover', focus)}
          />
          {isEvening && <span className="absolute inset-0 bg-night/40 mix-blend-multiply" />}
        </div>
      </div>
    </div>
  );
}
