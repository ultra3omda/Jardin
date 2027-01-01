import DirectoryScreen from '@/app/(app)/manage/directory';
import { StudentParents } from '@/components/students/student-parents';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

interface Account {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  createdAt: string;
  deletedAt: string | null;
  hasAccess: boolean;
}

const account = (
  id: string,
  firstName: string,
  lastName: string,
  deletedAt: string | null = null,
) => ({
  id,
  firstName,
  lastName,
  email: `${id}@school.test`,
  role: 'TEACHER',
  createdAt: '2026-09-01T08:00:00.000Z',
  deletedAt,
  hasAccess: true,
});

const KARIM = account('karim', 'Karim', 'Gharbi', '2027-01-04T08:00:00.000Z');
const SALMA = account('salma', 'Salma', 'Trabelsi');

/** The accounts of one kind, closed and opened like the real API does. */
function accountRoutes(kind: 'teachers' | 'parents' | 'staff', first: Account[]) {
  let accounts = first;
  const list = ({ searchParams }: URL) => {
    const all = searchParams.get('includeInactive') === 'true';
    const items = accounts.filter(({ deletedAt }) => all || !deletedAt);
    return { items, total: items.length };
  };
  const change = (id: string) => (_url: URL, body: unknown) => {
    const { isActive } = body as { isActive: boolean };
    const deletedAt = isActive ? null : '2027-01-05T09:00:00.000Z';
    accounts = accounts.map((a) => (a.id === id ? { ...a, deletedAt } : a));
    return accounts.find((a) => a.id === id);
  };
  return {
    [`GET /api/users/${kind}`]: list,
    ...Object.fromEntries(first.map(({ id }) => [`PATCH /api/users/${kind}/${id}`, change(id)])),
  };
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(close);

describe('Accounts of the school', () => {
  it('say that they have no address, rather than the one an import invented', async () => {
    const invented = { ...SALMA, email: 'parent-7f3a@import.invalid' };
    fakeSchoolApi(accountRoutes('teachers', [invented]));

    await open(<DirectoryScreen />);

    expect(texts()).toContain("Pas d'adresse e-mail");
    expect(texts().join(' ')).not.toContain('import.invalid');
  });

  it('include the closed ones, after the others, which can be opened again', async () => {
    fakeSchoolApi(accountRoutes('teachers', [KARIM, SALMA]));
    await open(<DirectoryScreen />);
    const names = texts().filter((text) => /^(Karim|Salma) /.test(text));
    expect(names).toEqual(['Salma Trabelsi', 'Karim Gharbi']);
    expect(texts()).toContain('Compte désactivé');

    await press('Réactiver Karim Gharbi');

    expect(texts()).not.toContain('Compte désactivé');
    expect(buttonNames()).toContain('Désactiver Karim Gharbi');
  });

  it('are closed after a question that says what changes, and stay on the list', async () => {
    const calls = fakeSchoolApi(accountRoutes('teachers', [SALMA]));
    await open(<DirectoryScreen />);

    await press('Désactiver Salma Trabelsi');
    expect(texts()).toContain('Désactiver le compte de Salma Trabelsi ?');
    expect(texts().join('\n')).toMatch(
      /ne pourra plus se connecter.*contrats en cours s'arrêtent.*à venir est supprimé.*réactiver.*ne rétablit pas ses contrats/s,
    );
    expect(calls.map(({ route }) => route)).toEqual(['GET /api/users/teachers']);
    await press('Désactiver');

    expect(texts()).toContain('Compte désactivé');
    expect(buttonNames()).toContain('Réactiver Salma Trabelsi');
  });

  it('may be of an employee who never opens Klasso, who loses no sign-in', async () => {
    const zohra = { ...account('zohra', 'Zohra', 'Ben Amor'), hasAccess: false };
    fakeSchoolApi({ ...accountRoutes('teachers', []), ...accountRoutes('staff', [zohra]) });
    await open(<DirectoryScreen />);
    await press('Personnel');
    expect(texts()).toContain('Sans accès');

    await press('Désactiver Zohra Ben Amor');

    expect(texts().join('\n')).toMatch(/contrats en cours s'arrêtent aujourd'hui/);
    expect(texts().join('\n')).not.toContain('se connecter');
  });

  it('are closed for parents too, whose links with their children are kept', async () => {
    fakeSchoolApi({
      ...accountRoutes('teachers', []),
      ...accountRoutes('parents', [account('nadia', 'Nadia', 'Zouari')]),
    });
    await open(<DirectoryScreen />);
    await press('Parents');

    await press('Désactiver Nadia Zouari');
    expect(texts().join('\n')).toMatch(/Les liens avec ses enfants sont gardés/);
    await press('Désactiver');

    expect(buttonNames()).toContain('Réactiver Nadia Zouari');
  });

  it('are closed on the file of their child too, read a moment before', async () => {
    const calls = fakeSchoolApi({
      ...accountRoutes('teachers', []),
      ...accountRoutes('parents', [account('nadia', 'Nadia', 'Zouari')]),
      'GET /api/parent-relations': () => ({ items: [], total: 0 }),
    });
    const timesRead = () =>
      calls.filter(({ route }) => route === 'GET /api/parent-relations').length;
    await open(
      <>
        <StudentParents studentId="s1" />
        <DirectoryScreen />
      </>,
    );
    expect(timesRead()).toBe(1);

    await press('Parents');
    await press('Désactiver Nadia Zouari');
    await press('Désactiver');

    expect(timesRead()).toBe(2);
  });

  it('say why the school refused', async () => {
    fakeSchoolApi({
      ...accountRoutes('teachers', [SALMA]),
      'PATCH /api/users/teachers/salma': () => refuse(404, { code: 'ACCOUNT_NOT_FOUND' }),
    });
    await open(<DirectoryScreen />);

    await press('Désactiver Salma Trabelsi');
    await press('Désactiver');

    expect(texts()).toContain("Ce compte n'existe pas ou a été fermé.");
    expect(texts()).not.toContain('Compte désactivé');
  });

  it('can be loaded again after a failure', async () => {
    let isDown = true;
    fakeSchoolApi({
      'GET /api/users/teachers': () => (isDown ? refuse(503) : { items: [SALMA], total: 1 }),
    });
    await open(<DirectoryScreen />);
    expect(texts()).toContain('Impossible de charger les comptes.');

    isDown = false;
    await press('Réessayer');
    expect(texts()).toContain('Salma Trabelsi');
  });
});

describe('A new account', () => {
  it('gives the password to pass on, and is on the list', async () => {
    let accounts = [SALMA];
    fakeSchoolApi({
      'GET /api/users/teachers': () => ({ items: accounts, total: accounts.length }),
      'POST /api/users/teachers': (_url, body) => {
        const created = { ...account('amel', '', ''), ...(body as object) };
        accounts = [...accounts, created];
        return { ...created, tempPassword: 'Jasmin-4821' };
      },
    });
    await open(<DirectoryScreen />);

    await press('Ajouter un compte');
    await type('Prénom', 'Amel');
    await type('Nom', 'Ben Salah');
    await type('E-mail', 'amel@school.test');
    await press('Créer');

    expect(texts()).toContain('Jasmin-4821');
    await press("J'ai noté le mot de passe");
    expect(texts()).not.toContain('Jasmin-4821');
    expect(texts()).toContain('Amel Ben Salah');
  });

  it('is refused with the way out when the address is that of a closed account', async () => {
    fakeSchoolApi({
      ...accountRoutes('teachers', [KARIM]),
      'POST /api/users/teachers': () => refuse(409, { code: 'ACCOUNT_DEACTIVATED' }),
    });
    await open(<DirectoryScreen />);

    await press('Ajouter un compte');
    await type('Prénom', 'Karim');
    await type('Nom', 'Gharbi');
    await type('E-mail', 'karim@school.test');
    await press('Créer');

    expect(texts()).toContain(
      "Un compte désactivé utilise déjà cette adresse e-mail. Réactivez-le au lieu d'en créer un autre.",
    );
  });
});
