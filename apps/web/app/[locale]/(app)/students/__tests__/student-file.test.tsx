import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRouter } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { StudentFile } from '@/lib/api/students';
import * as images from '@/lib/ui/resize-image';
import { useToastStore } from '@/lib/ui/use-toast';
import { inMenu } from '@/lib/test-utils/row-menu';
import { StudentDetail } from '../[id]/student-detail';
import { aStudentFile, CLASSES } from './a-student';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const STORAGE = 'https://storage.test/students/s1';
const PHOTO = 'https://photos.test/students/s1.jpg';
const lightPhoto = new File(['light'], 'photo.jpg', { type: 'image/jpeg' });

/** A school that holds one file, and changes it like the real one. */
function school(
  file: StudentFile = aStudentFile(),
  overrides: Record<string, (request: SentRequest) => unknown> = {},
) {
  let current = file;
  const change = (changes: Partial<StudentFile>) => (current = { ...current, ...changes });
  return fakeSchoolRoutes({
    'GET /api/students/s1': () => current,
    'PATCH /api/students/s1': ({ body }) => change(body as Partial<StudentFile>),
    'DELETE /api/students/s1': () => null,
    'POST /api/students/s1/restore': () => change({ archivedAt: null }),
    'POST /api/students/s1/photo-upload-url': () => ({
      uploadUrl: `${STORAGE}?signature=1`,
      finalUrl: PHOTO,
      expiresIn: 300,
    }),
    [`PUT ${STORAGE}`]: () => null,
    'GET /api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    'GET /api/parent-relations': () => ({ items: [], total: 0 }),
    ...overrides,
  });
}

const toasts = () => useToastStore.getState().toasts.map((toast) => toast.message);
const changesSent = (sent: SentRequest[]) =>
  sent.filter((r) => r.method === 'PATCH').map((r) => r.body);

async function openFile() {
  const user = userEvent.setup();
  render(<StudentDetail id="s1" />, { wrapper: frenchTab() });
  await screen.findByRole('heading', { name: 'Lina Ben Ali' });
  return user;
}

async function openForm() {
  const user = await openFile();
  await user.click(screen.getByRole('button', { name: 'Modifier' }));
  await screen.findByRole('option', { name: 'CP-B (CP)' });
  return user;
}

const save = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Enregistrer' }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T10:00:00Z') });
  vi.spyOn(images, 'resizeImage').mockResolvedValue(lightPhoto);
  URL.createObjectURL = () => 'blob:preview';
  URL.revokeObjectURL = () => {};
  useToastStore.setState({ toasts: [] });
  useRouter().push.mockClear();
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Changing the file of a pupil', () => {
  it('sends what was changed and nothing else, and erases what was emptied', async () => {
    const sent = school();
    const user = await openForm();

    await user.clear(screen.getByLabelText(/Ville/));
    await user.type(screen.getByLabelText(/Ville/), 'Sfax');
    await user.clear(screen.getByLabelText(/Notes médicales/));
    await user.selectOptions(screen.getByLabelText(/Nationalité/), '');
    await save(user);

    expect(await screen.findByText('Sfax')).toBeInTheDocument();
    expect(changesSent(sent)).toEqual([{ city: 'Sfax', medicalNotes: null, nationality: null }]);
    expect(screen.queryByText('Allergie aux arachides')).not.toBeInTheDocument();
  });

  it('gives access to every field of the file', async () => {
    school();
    await openForm();

    const values = [
      [/Prénom/, 'Lina'],
      [/^Nom/, 'Ben Ali'],
      [/Date de naissance/, '2019-03-08'],
      [/Sexe/, 'F'],
      [/Nationalité/, 'TN'],
      [/Langue maternelle/, 'ar'],
      [/^Classe/, 'c1'],
      [/Date d'inscription/, '2025-09-01'],
      [/Situation/, 'ACTIVE'],
      [/Scolarité antérieure/, 'Jardin des Oliviers'],
      [/E-mail de contact/, 'mere@famille.test'],
      [/Frères et sœurs/, 1],
      [/Adresse/, '12 rue des Orangers'],
      [/Ville/, 'Tunis'],
      [/Code postal/, '1000'],
      [/Pays/, 'TN'],
      [/Notes médicales/, 'Allergie aux arachides'],
    ] as const;
    for (const [label, value] of values) expect(screen.getByLabelText(label)).toHaveValue(value);
  });

  it('takes a pupil out of their class', async () => {
    const sent = school();
    const user = await openForm();

    await user.selectOptions(screen.getByLabelText(/^Classe/), 'Sans classe');
    await save(user);

    await waitFor(() => expect(changesSent(sent)).toEqual([{ classId: null }]));
  });

  it('says which class the pupil leaves and which one they join before it is saved', async () => {
    school();
    const user = await openForm();
    const classField = screen.getByLabelText(/^Classe/);
    expect(classField).not.toHaveAccessibleDescription(/quitte/);

    await user.selectOptions(classField, 'c2');

    expect(classField).toHaveAccessibleDescription(/quitte CP-A pour CP-B/);
  });

  it('offers the classes of this year and the next, not those that are over', async () => {
    school();
    await openForm();

    const options = within(screen.getByLabelText(/^Classe/)).getAllByRole('option');
    expect(options.map((o) => o.getAttribute('value'))).toEqual(['', 'c1', 'c2', 'c9']);
  });

  it('keeps showing the class of a year that is over to a pupil who is still in it', async () => {
    school(aStudentFile({ classId: 'c0' }));
    await openForm();

    expect(screen.getByLabelText(/^Classe/)).toHaveValue('c0');
  });

  it('says what is wrong beside the field, and sends nothing', async () => {
    const sent = school();
    const user = await openForm();

    await user.clear(screen.getByLabelText(/Prénom/));
    await user.clear(screen.getByLabelText(/E-mail de contact/));
    await save(user);

    await screen.findAllByRole('alert');
    expect(screen.getByLabelText(/Prénom/)).toHaveAccessibleDescription(
      'Ce champ est obligatoire.',
    );
    expect(screen.getByLabelText(/Prénom/)).toHaveFocus();
    expect(screen.getByLabelText(/E-mail de contact/)).toBeInvalid();
    expect(changesSent(sent)).toEqual([]);
  });

  it('says why the school refused and keeps what was typed', async () => {
    school(aStudentFile(), {
      'PATCH /api/students/s1': () => refuseWith(404, 'CLASS_NOT_FOUND'),
    });
    const user = await openForm();

    await user.selectOptions(screen.getByLabelText(/^Classe/), 'c2');
    await save(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Cette classe n'existe pas ou a été supprimée.",
    );
    expect(screen.getByLabelText(/^Classe/)).toHaveValue('c2');
  });

  it('does not lose a value that is not in a list', async () => {
    const sent = school(aStudentFile({ nationality: 'LY', motherTongue: 'ku' }));
    const user = await openForm();
    expect(screen.getByLabelText(/Nationalité/)).toHaveValue('LY');
    expect(screen.getByLabelText(/Langue maternelle/)).toHaveValue('ku');

    await user.type(screen.getByLabelText(/Prénom/), 'e');
    await save(user);

    await waitFor(() => expect(changesSent(sent)).toEqual([{ firstName: 'Linae' }]));
  });

  it('records that a pupil left, and does not ask for a class any more', async () => {
    const sent = school();
    const user = await openForm();

    await user.selectOptions(screen.getByLabelText(/Situation/), 'ALUMNI');
    expect(screen.getByLabelText(/^Classe/)).toBeDisabled();
    await save(user);

    await waitFor(() => expect(changesSent(sent)).toEqual([{ status: 'ALUMNI' }]));
  });
});

describe('The photo of a pupil', () => {
  const chooseFile = () => screen.getByLabelText(/Choisir une photo|Changer la photo/);
  const fromPhone = new File(['heavy'], 'IMG_2041.jpg', { type: 'image/jpeg' });

  it('is reduced, sent to the storage, then written on the file', async () => {
    const sent = school();
    const user = await openForm();

    await user.upload(chooseFile(), fromPhone);
    await save(user);

    await waitFor(() => expect(changesSent(sent)).toEqual([{ photoUrl: PHOTO }]));
    const upload = sent.find((r) => r.method === 'PUT');
    expect(upload?.body).toBe(lightPhoto);
    expect(sent.find((r) => r.path.endsWith('photo-upload-url'))?.body).toEqual({
      contentType: 'image/jpeg',
      size: lightPhoto.size,
    });
  });

  it('can be removed', async () => {
    const sent = school(aStudentFile({ photoUrl: PHOTO }));
    const user = await openForm();

    await user.click(screen.getByRole('button', { name: 'Retirer la photo' }));
    await save(user);

    await waitFor(() => expect(changesSent(sent)).toEqual([{ photoUrl: null }]));
  });

  it('leaves the file as it was when the storage does not take it, and says so', async () => {
    const sent = school(aStudentFile(), { [`PUT ${STORAGE}`]: () => refuseWith(403, 'EXPIRED') });
    const user = await openForm();

    await user.upload(chooseFile(), fromPhone);
    await save(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/fichier/);
    expect(changesSent(sent)).toEqual([]);
  });

  it('says beside it that a demo school takes none, and the rest is saved without it', async () => {
    const sent = school(aStudentFile({ photoUrl: PHOTO }), {
      'POST /api/students/s1/photo-upload-url': () => refuseWith(403, 'DEMO_TAKES_NO_FILE'),
    });
    const user = await openForm();
    await user.type(screen.getByLabelText(/Prénom/), 'e');
    await user.upload(chooseFile(), fromPhone);
    await save(user);

    // The form is long: the field at fault comes into view, as the others do.
    const refusal = await screen.findByRole('alert');
    expect(refusal).toHaveTextContent(/^Cette école de démonstration n'accepte pas de fichiers\./);
    expect(chooseFile()).toHaveAccessibleDescription(refusal.textContent!);
    expect(chooseFile()).toHaveFocus();

    // Taking the new photo off brings back the one of the file, which stays.
    await user.click(screen.getByRole('button', { name: 'Retirer la photo' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await save(user);

    await waitFor(() => expect(changesSent(sent)).toEqual([{ firstName: 'Linae' }]));
    expect(sent.some((r) => r.method === 'PUT')).toBe(false);
  });

  it('is forgotten, then removed, one press after the other', async () => {
    const sent = school(aStudentFile({ photoUrl: PHOTO }));
    const user = await openForm();
    const shown = () => document.querySelector('form img')?.getAttribute('src');
    const remove = () => user.click(screen.getByRole('button', { name: 'Retirer la photo' }));

    await user.upload(chooseFile(), fromPhone);
    await waitFor(() => expect(shown()).toBe('blob:preview'));
    await remove();
    expect(shown()).toBe(PHOTO);
    await remove();
    expect(shown()).toBeUndefined();
    await save(user);

    await waitFor(() => expect(changesSent(sent)).toEqual([{ photoUrl: null }]));
  });

  it('is refused at once when it is not an image', async () => {
    vi.mocked(images.resizeImage).mockRejectedValue(new DOMException('could not be decoded'));
    school();
    const user = await openForm();

    await user.upload(chooseFile(), fromPhone);

    expect(await screen.findByRole('alert')).toHaveTextContent(/ne peut pas être lue/);
  });
});

describe('What is opened from a file', () => {
  const addressOf = (name: string) =>
    screen.queryByRole('link', { name })?.getAttribute('href') ?? null;

  it('is the report card and what is owed, for the direction', async () => {
    school();
    await openFile();

    expect([addressOf('Bulletin'), addressOf('Sommes dues')]).toEqual([
      '/students/s1/bulletin',
      '/frais/impayes?student=s1',
    ]);
  });

  it('is nothing for a teacher, who reads the file', async () => {
    signIn('TEACHER');
    school();
    await openFile();

    expect([addressOf('Bulletin'), addressOf('Sommes dues')]).toEqual([null, null]);
    expect(screen.queryByRole('button', { name: /^Actions : / })).not.toBeInTheDocument();
  });

  it('starts with the health of the child, and says in one line what nobody filled in', async () => {
    school(aStudentFile({ medicalNotes: 'Allergie aux arachides', addressLine: null, city: null }));
    await openFile();

    const health = screen.getByText('Allergie aux arachides');
    const parents = screen.getByRole('heading', { name: 'Parents et tuteurs' });
    expect(health.compareDocumentPosition(parents)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText('Non renseigné : Adresse, Ville.')).toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });
});

describe('Archiving a pupil', () => {
  it('asks first, says that nothing is erased, then goes back to the list', async () => {
    const sent = school();
    const user = await openFile();

    await user.click(await inMenu(user, 'Archiver'));
    const dialog = within(screen.getByRole('dialog', { name: 'Archiver Lina Ben Ali ?' }));
    expect(dialog.getByText(/Rien n'est effacé/)).toBeInTheDocument();
    expect(sent.some((r) => r.method === 'DELETE')).toBe(false);

    await user.click(dialog.getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(useRouter().push).toHaveBeenCalledWith('/students'));
    expect(sent.some((r) => r.method === 'DELETE')).toBe(true);
    expect(toasts()).toEqual(['1 élève archivé.']);
  });

  it('says why it was refused', async () => {
    school(aStudentFile(), {
      'DELETE /api/students/s1': () => refuseWith(403, 'FORBIDDEN_ROLE', 'Réservé à la direction.'),
    });
    const user = await openFile();

    await user.click(await inMenu(user, 'Archiver'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(toasts()).toEqual(['Réservé à la direction.']));
    expect(useRouter().push).not.toHaveBeenCalled();
  });

  it('is undone from the file itself', async () => {
    const sent = school(aStudentFile({ archivedAt: '2026-11-30T09:00:00.000Z' }));
    const user = await openFile();
    expect(screen.getByText(/archivé.* le 30\/11\/2026/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Restaurer' }));

    expect(await screen.findByRole('button', { name: 'Modifier' })).toBeInTheDocument();
    expect(sent.some((r) => r.path === '/api/students/s1/restore')).toBe(true);
  });
});

describe('Reading the file of a pupil', () => {
  it('shows a teacher only what the school gives them, and no button', async () => {
    signIn('TEACHER');
    const {
      parentEmail: _email,
      addressLine: _address,
      city: _city,
      postalCode: _postalCode,
      country: _country,
      previousSchooling: _previous,
      medicalNotes: _notes,
      ...file
    } = aStudentFile();
    school(file);
    await openFile();

    expect(screen.queryByText(/Adresse|E-mail de contact|Notes médicales/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('writes dates, countries and languages as people read them', async () => {
    school();
    await openFile();

    expect(screen.getByText('08/03/2019')).toBeInTheDocument();
    expect(screen.getAllByText('Tunisie')).toHaveLength(2);
    expect(screen.getByText('arabe')).toBeInTheDocument();
  });

  it('offers to try again when the file could not be loaded', async () => {
    let answers = 0;
    school(aStudentFile(), {
      'GET /api/students/s1': () => (answers++ === 0 ? refuseWith(503, 'DOWN') : aStudentFile()),
    });
    const user = userEvent.setup();
    render(<StudentDetail id="s1" />, { wrapper: frenchTab() });

    await user.click(await screen.findByRole('button', { name: /Réessayer/ }));

    expect(await screen.findByRole('heading', { name: 'Lina Ben Ali' })).toBeInTheDocument();
  });

  it('says that a pupil does not exist, which trying again will not change', async () => {
    fakeSchoolRoutes({});
    render(<StudentDetail id="s1" />, { wrapper: frenchTab() });

    expect(await screen.findByText('Élève introuvable.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Élèves' })).toHaveAttribute('href', '/students');
  });
});
