import type { TenantType, UserRole } from '@/lib/auth/types';

/** Those a screen can be made for. How each is called is in the texts `shell.closed`. */
const AUDIENCES = {
  school: ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'],
  team: ['SCHOOL_ADMIN', 'TEACHER', 'STAFF'],
  classroom: ['SCHOOL_ADMIN', 'TEACHER'],
  teachers: ['TEACHER'],
  classroomAndParents: ['SCHOOL_ADMIN', 'TEACHER', 'PARENT'],
  parents: ['PARENT'],
  platform: ['SUPER_ADMIN', 'COMMERCIAL'],
} as const satisfies Record<string, readonly UserRole[]>;

type Audience = keyof typeof AUDIENCES;

/**
 * Whom the screens are for, by their path in `app/(app)/`. A page over a list is for those the
 * list is for, unless it has a line of its own. One that no line covers is for everybody; the
 * folder `manage` has its own list (`manage-hub.ts`).
 */
const READERS: Record<string, Audience> = {
  students: 'school',
  classes: 'team',
  'classes/schedule': 'teachers',
  pedagogy: 'classroomAndParents',
  'pedagogy/evaluations': 'classroom',
  'pedagogy/homework': 'classroom',
  life: 'classroomAndParents',
  messages: 'school',
  bulletin: 'school',
  parent: 'parents',
  'parent/calendar': 'school',
  commercial: 'platform',
};

/** A nursery gives neither marks nor homework, and writes down no incident. */
const NOT_FOR_A_NURSERY = ['pedagogy', 'bulletin', 'parent/homework', 'parent/discipline'];

const isUnder = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);

function audienceOf(path: string): Audience | undefined {
  const [closest] = Object.entries(READERS)
    .filter(([folder]) => isUnder(path, folder))
    .sort(([a], [b]) => b.length - a.length);
  return closest?.[1];
}

/** Why a screen stays closed to someone who has its address, if it does. */
export function whyScreenClosed(
  path: string,
  role: UserRole,
  school: TenantType | undefined,
): Exclude<Audience, 'school'> | 'noSchool' | 'nursery' | null {
  const audience = audienceOf(path);
  if (!audience) return null;
  if (!school && audience !== 'platform') return 'noSchool';
  if (school === 'KINDERGARTEN' && NOT_FOR_A_NURSERY.some((folder) => isUnder(path, folder))) {
    return 'nursery';
  }
  const readers: readonly UserRole[] = AUDIENCES[audience];
  // Everybody in a school may read what is for the school.
  return audience === 'school' || readers.includes(role) ? null : audience;
}
