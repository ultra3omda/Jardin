import { type ClassRef, foldName, matchClass } from '../../classes/class-lookup';
import type { ExportedPupil } from './export-files';
import { groupBy } from '../../common/group-by';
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
  const others = groups.filter(({ id }) => !named.get(id));
  const renamed = renamedClasses(
    sharingAClass(others),
    open.filter((schoolClass) => ![...named.values()].includes(schoolClass)),
    pupilsIn(pupils, school.pupils),
  );
  const missing = others.filter(({ name }) => !renamed.has(foldName(name)));
  const create = sharingAClass(missing).map(({ name, level }) => ({ id: newId(), name, level }));

  const classes = new Map(
    groups.map(({ id, name }): [string, KnownClass | NewClass | null] => [
      id,
      named.get(id) ?? renamed.get(foldName(name)) ?? matchClass(create, name),
    ]),
  );
  const classOf = (groupId: string) => classes.get(groupId) ?? null;
  const refsOf = (some: readonly Group[]) => some.map(({ id }) => groupRef(id));
  return {
    create,
    classOf: (groupId) => toRef(classOf(groupId)),
    remarks: [
      ...remarksOn('deleted-classes', refsOf(missing.filter(wasDeletedIn(school.classes)))),
      ...remarksOn(
        'renamed-classes',
        refsOf(others.filter(({ name }) => renamed.has(foldName(name)))),
      ),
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

/** One group for each class: those that nothing tells apart are in the same one. */
function sharingAClass(groups: readonly Group[]): Group[] {
  return [...groupBy(groups, ({ name }) => foldName(name)).values()].flatMap((some) => {
    const pupilIds = new Set(some.flatMap((group) => [...group.pupilIds]));
    return some.slice(0, 1).map((group) => ({ ...group, pupilIds }));
  });
}

/** The pupils of the export who are in Klasso, and the class they are in there. */
function pupilsIn(rows: readonly ExportedPupil[], known: School['pupils']): School['pupils'] {
  const exported = new Set(rows.map(({ ekId }) => ekId));
  return known.filter(({ ekId }) => ekId !== null && exported.has(ekId));
}

/**
 * The classes whose group has another name now, changed in Klasso or in EducaKids. Pupils
 * tell: most of one are in the other, or some of them are and the level is the same.
 * Without this the group would come back beside its class, and take the pupils out of it.
 * A class goes to the group that has the most of them; the key is the name of that group.
 */
function renamedClasses(
  groups: readonly Group[],
  free: readonly KnownClass[],
  pupils: School['pupils'],
): ReadonlyMap<string, KnownClass> {
  const pairs = groups.flatMap(({ name, level, pupilIds }) => {
    const members = pupils.filter(({ ekId }) => ekId !== null && pupilIds.has(ekId));
    return free.map((schoolClass) => {
      const isInside = ({ classId }: School['pupils'][number]) => classId === schoolClass.id;
      const common = members.filter(isInside).length;
      const isMost = common > members.length / 2 || common > pupils.filter(isInside).length / 2;
      const isSameLevel = foldName(schoolClass.level) === foldName(level);
      const isLikely = isMost || (common > 0 && isSameLevel);
      return { key: foldName(name), schoolClass, common, isLikely };
    });
  });
  return pairs
    .filter(({ isLikely }) => isLikely)
    .sort((one, other) => other.common - one.common)
    .reduce<ReadonlyMap<string, KnownClass>>(
      (found, { key, schoolClass }) =>
        found.has(key) || [...found.values()].includes(schoolClass)
          ? found
          : new Map([...found, [key, schoolClass]]),
      new Map(),
    );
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
