import { MANAGE_ENTRIES, DOMAIN_ORDER, groupByDomain } from '@/lib/manage-hub';
import { manageScreens, toolsFor, whyClosed } from '@/lib/manage-tools';

describe('manage-hub grouping', () => {
  it('donne un domaine connu à chaque entrée', () => {
    for (const e of MANAGE_ENTRIES) {
      expect(DOMAIN_ORDER).toContain(e.domain);
    }
  });
  it("groupByDomain rend des sections dans l'ordre des domaines, sans groupe vide", () => {
    const groups = groupByDomain(MANAGE_ENTRIES);
    const ids = groups.map((g) => g.domain);
    expect(ids).toEqual(DOMAIN_ORDER.filter((d) => MANAGE_ENTRIES.some((e) => e.domain === d)));
    for (const g of groups) expect(g.entries.length).toBeGreaterThan(0);
  });
  it("place Finances/Caisse/Impayés dans le domaine finance", () => {
    const fin = groupByDomain(MANAGE_ENTRIES).find((g) => g.domain === 'finance')!;
    expect(fin.entries.map((e) => e.route)).toEqual(
      expect.arrayContaining(['/(app)/manage/finance', '/(app)/manage/caisse', '/(app)/manage/unpaid']),
    );
  });
});

describe('the tools of each role', () => {
  const titles = (...of: Parameters<typeof toolsFor>) => toolsFor(...of).map(({ title }) => title);

  it('give the staff what they keep every day, and not the till before the school says so', () => {
    expect(titles('STAFF', 'PRIMARY_SCHOOL')).toEqual([
      'Élèves',
      'Cantine',
      'Transport',
      'Santé',
      'Sécurité',
      'Mon dossier',
      'Rendez-vous',
      'Calendrier',
      'Imports',
    ]);
  });

  it('give a teacher the marks, the observations and the appointments', () => {
    expect(titles('TEACHER', 'PRIMARY_SCHOOL')).toEqual([
      'Élèves',
      'Notes et devoirs',
      'Observations',
      'Activités',
      'Discipline',
      'Mon dossier',
      'Rendez-vous',
      'Calendrier',
    ]);
  });

  it('have no marks and no sanctions at the nursery', () => {
    expect(titles('TEACHER', 'KINDERGARTEN')).toEqual([
      'Enfants',
      'Observations',
      'Activités',
      'Mon dossier',
      'Rendez-vous',
      'Calendrier',
    ]);
    expect(titles('SCHOOL_ADMIN', 'KINDERGARTEN')).toEqual(expect.arrayContaining(['Journal']));
    expect(titles('SCHOOL_ADMIN', 'KINDERGARTEN')).not.toEqual(
      expect.arrayContaining(['Matières']),
    );
  });

  it('speak of children and sections at the nursery', () => {
    const roles = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF'] as const;
    const said = roles.flatMap((role) =>
      toolsFor(role, 'KINDERGARTEN').map(({ title, subtitle }) => `${title}: ${subtitle}`),
    );

    expect(said.filter((text) => /élève|classe|enseignant/i.test(text))).toEqual([]);
    expect(manageScreens('KINDERGARTEN')).toContainEqual({ name: 'classes', title: 'Sections' });
    expect(manageScreens('MIXED')).toContainEqual({ name: 'classes', title: 'Classes' });
  });

  it('are none for a parent and for the people of the platform', () => {
    expect(toolsFor('PARENT', 'PRIMARY_SCHOOL')).toEqual([]);
    expect(toolsFor('SUPER_ADMIN', 'PRIMARY_SCHOOL')).toEqual([]);
  });
});

describe('a screen opened by its address', () => {
  it('stays closed to the roles the API refuses', () => {
    expect(whyClosed('finance', 'TEACHER', 'PRIMARY_SCHOOL')).toBe('role');
    expect(whyClosed('finance', 'STAFF', 'PRIMARY_SCHOOL')).toBe('role');
    expect(whyClosed('finance', 'SCHOOL_ADMIN', 'PRIMARY_SCHOOL')).toBeNull();
    expect(whyClosed('observations', 'PARENT', 'PRIMARY_SCHOOL')).toBe('role');
  });

  it('opens to those the API answers, even when it is left out of their tools', () => {
    expect(whyClosed('caisse', 'STAFF', 'PRIMARY_SCHOOL')).toBeNull();
  });

  it('stays closed in a school that has no use for it', () => {
    expect(whyClosed('subjects', 'SCHOOL_ADMIN', 'KINDERGARTEN')).toBe('school');
    expect(whyClosed('subjects', 'SCHOOL_ADMIN', 'MIXED')).toBeNull();
  });

  it('stays closed when nobody said whom it is for', () => {
    expect(whyClosed('unknown', 'SCHOOL_ADMIN', 'MIXED')).toBe('role');
  });
});
