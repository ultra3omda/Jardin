import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import * as images from '@/lib/ui/resize-image';
import { CreateStudentForm } from '../new/create-student-form';
import { aStudentFile, CLASSES } from './a-student';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const STORAGE = 'https://storage.test/students/s1';
const PHOTO = 'https://photos.test/students/s1.jpg';
const lightPhoto = new File(['light'], 'photo.jpg', { type: 'image/jpeg' });
const MOTHER = {
  id: 'mere',
  firstName: 'Salma',
  lastName: 'Ben Ali',
  email: 'mere@famille.test',
  role: 'PARENT',
  createdAt: '2025-09-01T08:00:00.000Z',
  deletedAt: null,
};

function school(overrides: Record<string, (request: SentRequest) => unknown> = {}) {
  return fakeSchoolRoutes({
    'GET /api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    'GET /api/parents': () => ({ items: [MOTHER], total: 1 }),
    'POST /api/students': () => aStudentFile(),
    'POST /api/students/s1/photo-upload-url': () => ({
      uploadUrl: `${STORAGE}?signature=1`,
      finalUrl: PHOTO,
      expiresIn: 300,
    }),
    [`PUT ${STORAGE}`]: () => null,
    'PATCH /api/students/s1': () => aStudentFile({ photoUrl: PHOTO }),
    ...overrides,
  });
}

const written = (sent: SentRequest[]) =>
  sent.filter((r) => r.method !== 'GET').map((r) => `${r.method} ${r.path}`);

async function openForm() {
  const user = userEvent.setup();
  render(<CreateStudentForm />, { wrapper: frenchTab() });
  await screen.findByRole('option', { name: 'CP-B (CP)' });
  return user;
}

/** What the school cannot do without. */
async function fillIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Prénom/), 'Lina');
  await user.type(screen.getByLabelText(/^Nom/), 'Ben Ali');
  await user.type(screen.getByLabelText(/Date de naissance/), '2019-03-08');
  await user.selectOptions(screen.getByLabelText(/Sexe/), 'F');
  await user.selectOptions(screen.getByLabelText(/^Classe/), 'c1');
  await user.click(screen.getByLabelText(/Parent ou tuteur/));
  await user.click(await screen.findByRole('option', { name: /Salma Ben Ali/ }));
}

const enrol = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: "Inscrire l'élève" }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T10:00:00Z') });
  vi.spyOn(images, 'resizeImage').mockResolvedValue(lightPhoto);
  URL.createObjectURL = () => 'blob:preview';
  URL.revokeObjectURL = () => {};
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Enrolling a pupil', () => {
  it('sends what was filled in, by the id of the class, and shows where to go next', async () => {
    const sent = school();
    const user = await openForm();

    await fillIn(user);
    await enrol(user);

    expect(await screen.findByRole('link', { name: 'Voir la fiche' })).toHaveAttribute(
      'href',
      '/students/s1',
    );
    expect(sent.find((r) => r.method === 'POST')?.body).toEqual({
      firstName: 'Lina',
      lastName: 'Ben Ali',
      dateOfBirth: '2019-03-08',
      sex: 'F',
      classId: 'c1',
      parentEmail: 'mere@famille.test',
      parentRelationType: 'MOTHER',
      motherTongue: 'ar',
      country: 'TN',
      siblingsCount: 0,
    });
  });

  it('says what is missing beside each field, and sends nothing', async () => {
    const sent = school();
    const user = await openForm();

    await enrol(user);

    await screen.findAllByRole('alert');
    for (const [label, message] of [
      [/Prénom/, 'Ce champ est obligatoire.'],
      [/^Nom/, 'Ce champ est obligatoire.'],
      [/Date de naissance/, 'Choisissez une date.'],
      [/Sexe/, 'Faites un choix dans la liste.'],
      [/^Classe/, 'Ce champ est obligatoire.'],
      [/Parent ou tuteur/, 'Ce champ est obligatoire.'],
    ] as const) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message);
    }
    expect(screen.getByLabelText(/Prénom/)).toHaveFocus();
    expect(written(sent)).toEqual([]);
  });

  it('does not offer the classes of a year that is over', async () => {
    school();
    await openForm();

    const options = within(screen.getByLabelText(/^Classe/)).getAllByRole('option');
    expect(options.map((o) => o.getAttribute('value'))).toEqual(['', 'c1', 'c2', 'c9']);
  });

  it('does not say that no parent matches when their accounts could not be read', async () => {
    let isDown = true;
    school({
      'GET /api/parents': () => (isDown ? refuseWith(503, 'DOWN') : { items: [MOTHER], total: 1 }),
    });
    const user = await openForm();

    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(screen.queryByLabelText(/Parent ou tuteur/)).not.toBeInTheDocument();

    isDown = false;
    await user.click(retry);
    await user.click(await screen.findByLabelText(/Parent ou tuteur/));
    expect(await screen.findByRole('option', { name: /Salma Ben Ali/ })).toBeInTheDocument();
  });

  it('says why the school refused, and keeps what was typed', async () => {
    school({
      'POST /api/students': () =>
        refuseWith(400, 'PARENT_ACCOUNT_NOT_FOUND', 'Aucun compte parent n’utilise cette adresse.'),
    });
    const user = await openForm();

    await fillIn(user);
    await enrol(user);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText(/Prénom/)).toHaveValue('Lina');
  });

  it('starts again with an empty form for the next pupil', async () => {
    school();
    const user = await openForm();
    await user.upload(
      screen.getByLabelText('Choisir une photo'),
      new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
    );
    await fillIn(user);
    await enrol(user);

    await user.click(await screen.findByRole('button', { name: 'Inscrire un autre élève' }));

    expect(screen.getByLabelText(/Prénom/)).toHaveValue('');
    expect(screen.getByLabelText('Choisir une photo')).toBeInTheDocument();
  });
});

describe('The photo chosen while enrolling', () => {
  const fromPhone = new File(['heavy'], 'IMG_2041.jpg', { type: 'image/jpeg' });

  it('is saved on the file of the new pupil', async () => {
    const sent = school();
    const user = await openForm();

    await user.upload(screen.getByLabelText('Choisir une photo'), fromPhone);
    await fillIn(user);
    await enrol(user);

    await waitFor(() =>
      expect(written(sent)).toEqual([
        'POST /api/students',
        'POST /api/students/s1/photo-upload-url',
        `PUT ${STORAGE}`,
        'PATCH /api/students/s1',
      ]),
    );
    expect(sent.at(-1)?.body).toEqual({ photoUrl: PHOTO });
    expect(sent.find((r) => r.method === 'PUT')?.body).toBe(lightPhoto);
  });

  it('is left out by a demo school, which says why once the pupil is enrolled', async () => {
    const sent = school({
      'POST /api/students/s1/photo-upload-url': () => refuseWith(403, 'DEMO_TAKES_NO_FILE'),
    });
    const user = await openForm();
    await user.upload(screen.getByLabelText('Choisir une photo'), fromPhone);
    await fillIn(user);
    await enrol(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "La photo n'a pas été enregistrée. Cette école de démonstration n'accepte pas de fichiers.",
    );
    expect(screen.getByRole('link', { name: 'Voir la fiche' })).toBeInTheDocument();
    expect(written(sent)).toEqual(['POST /api/students', 'POST /api/students/s1/photo-upload-url']);
  });

  it('can be sent again when it failed, without enrolling the pupil twice', async () => {
    let attempts = 0;
    const sent = school({
      [`PUT ${STORAGE}`]: () => (attempts++ === 0 ? refuseWith(503, 'DOWN') : null),
    });
    const user = await openForm();
    await user.upload(screen.getByLabelText('Choisir une photo'), fromPhone);
    await fillIn(user);
    await enrol(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/photo n'a pas été enregistrée/);
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    await waitFor(() => expect(sent.at(-1)?.body).toEqual({ photoUrl: PHOTO }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(written(sent).filter((r) => r === 'POST /api/students')).toHaveLength(1);
  });
});
