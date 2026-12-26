import type { ReactNode } from 'react';

import { Illustration } from '@/components/ui/illustration';
import { PageHeader } from '@/components/ui/page-header';
import type { TenantType, UserRole } from '@/lib/auth/types';
import type { SpotName } from '@/lib/illustrations/catalogue';

/** Width of the picture, in pixels. On a phone the style sheet makes it smaller. */
const PICTURE_WIDTH = 176;

/** What each person finds at the school in the morning. */
const PICTURES: Partial<Record<UserRole, SpotName>> = {
  TEACHER: 'aucune-note',
  STAFF: 'cantine-service',
  PARENT: 'entree-portail',
};
const NURSERY_PICTURES: Partial<Record<UserRole, SpotName>> = {
  TEACHER: 'journal-en-attente',
};
const THE_SCHOOL: SpotName = 'semaine-vide';

const pictureOf = (role: UserRole, school: TenantType | undefined): SpotName =>
  (school === 'KINDERGARTEN' ? NURSERY_PICTURES[role] : undefined) ?? PICTURES[role] ?? THE_SCHOOL;

interface Props {
  title: string;
  description: ReactNode;
  role: UserRole;
  school: TenantType | undefined;
}

/**
 * The top of the first screen: who is greeted, the day, the school, on a tint of its colour, with
 * a picture of the place. It is the one coloured band of the back-office: no other page has it.
 */
export function Welcome({ title, description, role, school }: Props) {
  return (
    <div className="flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-primary/10 ps-5 sm:ps-8">
      <PageHeader title={title} description={description} className="min-w-0 flex-1 py-6" />
      <Illustration
        name={pictureOf(role, school)}
        width={PICTURE_WIDTH}
        isEager
        // Taller than the band: the band cuts what is above and under the picture, which is empty.
        className="-my-6 me-2 w-28 shrink-0 self-center sm:me-8 sm:w-44"
      />
    </div>
  );
}
