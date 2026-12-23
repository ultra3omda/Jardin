import { type ClassRef, foldName, matchClass } from '../../classes/class-lookup';
import type { ExportedPupil } from './export-files';
import { groupBy } from './group-by';
import { groupRef, type Remark, remarksOn } from './remarks';
import type { KnownClass, KnownPupil } from './school-snapshot';

export interface NewClass {
  id: string;
  name: string;
  level: string;
}

export interface GroupsPlan {
  create: NewClass[];
  /** The class a group of EducaKids goes in; null for a pupil who has no group. */
  classOf: (groupId: string) => ClassRef | null;
  remarks: Remark[];
}

interface Group {
  id: string;
  /** The name of its class: the group's own, with the level when two groups share it. */
  name: string;
  level: string;
  pupilIds: ReadonlySet<string>;
}

interface School {
  classes: readonly KnownClass[];
  pupils: readonly Pick<KnownPupil, 'ekId' | 'classId'>[];
}

/** What deleting a class adds to its name (`classes/class-names.ts`). */
const DELETED_SUFFIX = / \(supprimée(?: \d+)?\)$/;

/** « Jardin d'enfants -3ans: 3ans-Les Essais » : the level, then the name. */
export function parseGroupLabel(label: string): { level: string; name: string } {
  const [level = '', ...name] = label.split(':');
  return { level: level.trim(), name: name.join(':').trim() || level.trim() };
}

/** Which class each group of the export goes in: the one that exists, or a new one. */
export function planGroups(
  pupils: readonly ExportedPupil[],
  school: School,
  newId: () => string,
): GroupsPlan {
  const groups = groupsOf(pupils);
  const open = school.classes.filter(({ isDeleted }) => !isDeleted);
  const named = new Map(groups.map((group) => [group.id, matchClass(open, group.name)]));
  const renamed = renamedClasses(
    groups.filter(({ id }) => !named.get(id)),
    open.filter((schoolClass) => ![...named.values()].includes(schoolClass)),
    school.pupils,
  );
  const missing = groups.filter(({ id }) => !named.get(id) && !renamed.has(id));
  const create = [...groupBy(missing, ({ name }) => foldName(name)).values()].flatMap(([group]) =>
    group ? [{ id: newId(), name: group.name, level: group.level }] : [],
  );

  const classOf = (groupId: string): KnownClass | NewClass | null =>
    named.get(groupId) ??
    renamed.get(groupId) ??
    matchClass(create, groups.find(({ id }) => id === groupId)?.name ?? '');
  const refsOf = (some: readonly Group[]) => some.map(({ id }) => groupRef(id));
  return {
    create,
    classOf: (groupId) => toRef(classOf(groupId)),
    remarks: [
      ...remarksOn('deleted-classes', refsOf(missing.filter(wasDeletedIn(school.classes)))),
      ...remarksOn('renamed-classes', refsOf(groups.filter(({ id }) => renamed.has(id)))),
      ...remarksOn(
        'groups-without-educator',
        refsOf(groups.filter(({ id }) => !hasEducator(classOf(id)))),
      ),
    ],
  };
}

function groupsOf(pupils: readonly ExportedPupil[]): Group[] {
  const byGroup = groupBy(
    pupils.filter(({ groupLabel }) => groupLabel !== ''),
    ({ groupId }) => groupId,
  );
  const groups = [...byGroup].map(([id, members]) => ({
    id,
    ...parseGroupLabel(members[0]?.groupLabel ?? ''),
    pupilIds: new Set(members.flatMap(({ ekId }) => ekId ?? [])),
  }));
  return groups.map((group) => {
    const isShared = groups.some(
      ({ name, level }) =>
        foldName(name) === foldName(group.name) && foldName(level) !== foldName(group.level),
    );
    return isShared ? { ...group, name: `${group.name} (${group.level})` } : group;
  });
}

/**
 * The classes that the school gave another name: most of the pupils an earlier
 * import put in the group are in there. Without this, the group would come back
 * under its old name, and take its pupils out of the renamed class.
 */
function renamedClasses(
  groups: readonly Group[],
  free: readonly KnownClass[],
  pupils: School['pupils'],
): Map<string, KnownClass> {
  const found = new Map<string, KnownClass>();
  for (const { id, pupilIds } of groups) {
    const known = pupils.filter(({ ekId }) => ekId !== null && pupilIds.has(ekId));
    const home = free.find(
      (schoolClass) =>
        ![...found.values()].includes(schoolClass) &&
        known.filter(({ classId }) => classId === schoolClass.id).length > known.length / 2,
    );
    if (home) found.set(id, home);
  }
  return found;
}

function wasDeletedIn(classes: readonly KnownClass[]): (group: Group) => boolean {
  const deleted = classes
    .filter(({ isDeleted }) => isDeleted)
    .map(({ name }) => foldName(name.replace(DELETED_SUFFIX, '')));
  return ({ name }) => deleted.includes(foldName(name));
}

function hasEducator(schoolClass: KnownClass | NewClass | null): boolean {
  return schoolClass !== null && 'hasEducator' in schoolClass && schoolClass.hasEducator;
}

function toRef(schoolClass: ClassRef | null): ClassRef | null {
  return schoolClass && { id: schoolClass.id, name: schoolClass.name };
}
