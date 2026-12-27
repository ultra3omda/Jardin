import type { ReactNode } from 'react';

import { Illustration } from '@/components/ui/illustration';
import { PageHeader } from '@/components/ui/page-header';
import type { TenantType, UserRole } from '@/lib/auth/types';
import type { SceneName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

/** Width of the picture on a wide screen, in pixels. On a phone it takes a third of the band. */
const PICTURE_WIDTH = 352;
const PICTURE_SIZES = '(min-width: 640px) 352px, 33vw';

interface Place {
  picture: SceneName;
  /** What the band keeps of the picture: the faces, neither the floor nor the ceiling. */
  focus: string;
}

const OFFICE: Place = { picture: 'scene-direction', focus: 'object-[38%_35%]' };
const NURSERY_ROOM: Place = { picture: 'jardin-enfants', focus: 'object-[40%_52%]' };

/** Where each person spends their day. */
const PLACES: Partial<Record<UserRole, Place>> = {
  TEACHER: { picture: 'scene-classe', focus: 'object-[30%_55%]' },
  STAFF: { picture: 'accueil-journee', focus: 'object-[50%_48%]' },
  PARENT: { picture: 'soir-parents', focus: 'object-[62%_38%]' },
};
const NURSERY_PLACES: Partial<Record<UserRole, Place>> = { TEACHER: NURSERY_ROOM };

const placeOf = (role: UserRole, school: TenantType | undefined): Place =>
  (school === 'KINDERGARTEN' ? NURSERY_PLACES[role] : undefined) ?? PLACES[role] ?? OFFICE;

interface Props {
  title: string;
  description: ReactNode;
  role: UserRole;
  school: TenantType | undefined;
}

/**
 * The top of the first screen: who is greeted, the day, the school, on a tint of its colour, and
 * the place where they spend it. It is the one coloured band of the back-office: no other page
 * has it.
 */
export function Welcome({ title, description, role, school }: Props) {
  const { picture, focus } = placeOf(role, school);
  return (
    <div className="flex min-h-36 items-stretch justify-between gap-4 overflow-hidden rounded-2xl bg-primary/10 ps-5 sm:min-h-44 sm:ps-8">
      <PageHeader title={title} description={description} className="min-w-0 flex-1 py-6" />
      {/* The picture follows the height of the words, whatever its own. */}
      <div className="relative w-1/3 shrink-0 sm:w-[22rem]">
        <Illustration
          name={picture}
          width={PICTURE_WIDTH}
          sizes={PICTURE_SIZES}
          isEager
          className={cn('absolute inset-0 h-full w-full rounded-s-[2.5rem] object-cover', focus)}
        />
      </div>
    </div>
  );
}
