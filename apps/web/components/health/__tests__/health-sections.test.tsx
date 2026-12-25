import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, pupil, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { InfirmaryVisit, Vaccination } from '@/lib/api/health';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { HealthRecordsSection } from '../health-records-section';
import { InfirmaryVisitsSection } from '../infirmary-visits-section';
import { VaccinationsSection } from '../vaccinations-section';

const LINA = pupil('s1', 'Lina', 'Ben Ali');
const written = { recordedById: 'u1', createdAt: '', updatedAt: '' };

const VISIT: InfirmaryVisit = {
  id: 'v1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  visitedAt: '2026-12-23T04:30:00.000Z',
  reason: 'Fièvre',
  treatment: null,
  temperature: 38.5,
  outcome: 'RETURNED_TO_CLASS',
  ...written,
};

const VACCINE: Vaccination = {
  id: 'x1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  vaccineName: 'DTP',
  administeredAt: '2026-01-05',
  nextDueAt: '2027-01-05',
  notes: null,
  ...written,
};

function openInfirmary(...visits: InfirmaryVisit[]) {
  const register = fakeRegister('/api/infirmary-visits', visits, (v) => v.studentName);
  fakeSchoolApi({
    ...register.routes,
    '/api/students/directory': () => ({ items: [LINA], total: 1 }),
  });
  renderScreen(<InfirmaryVisitsSection canManage />);
  return { user: userEvent.setup(), writes: register.writes };
}

function openVaccinations(...vaccinations: Vaccination[]) {
  const register = fakeRegister('/api/vaccinations', vaccinations, (v) => v.studentName);
  fakeSchoolApi({
    ...register.routes,
    '/api/students/directory': () => ({ items: [LINA], total: 1 }),
  });
  renderScreen(<VaccinationsSection canManage />);
  return { user: userEvent.setup(), writes: register.writes };
}

async function choosePupil(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('combobox', { name: 'Élève' }));
  await user.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), 'lina');
  await user.click(await screen.findByRole('option', { name: /Lina Ben Ali/ }));
}

beforeEach(() => {
  signIn('STAFF');
  // Not the time zone of any computer that runs this test: only the school's can be right.
  useAuthStore.setState({ tenant: { timezone: 'Asia/Dubai' } as AuthTenant });
});
afterEach(closeSchool);

describe('Infirmerie', () => {
  it('records and shows the time of a visit on the clock of the school', async () => {
    const { user, writes } = openInfirmary(VISIT);
    expect(await screen.findByText(/23 déc\. 2026.* 08:30/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Nouveau passage' }));
    await choosePupil(user);
    await user.type(screen.getByLabelText('Date et heure'), '2026-12-24T10:15');
    await user.type(screen.getByLabelText('Motif'), 'Chute');
    await user.type(screen.getByLabelText('Température (°C)'), '37,8');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      method: 'POST',
      body: {
        studentId: 's1',
        visitedAt: '2026-12-24T06:15:00.000Z',
        reason: 'Chute',
        temperature: 37.8,
      },
    });
  });

  it('edits a visit without moving its time, and can remove the temperature', async () => {
    const { user, writes } = openInfirmary(VISIT);
    await user.click(await screen.findByRole('button', { name: /^Modifier/ }));
    expect(
      screen.getByRole('dialog', { name: 'Modifier le passage de Lina Ben Ali' }),
    ).toBeVisible();
    // A visit stays with its pupil: the API would ignore another one.
    expect(screen.queryByRole('combobox', { name: 'Élève' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Date et heure')).toHaveValue('2026-12-23T08:30');

    expect(screen.getByLabelText('Température (°C)')).toHaveValue('38,5');
    await user.clear(screen.getByLabelText('Température (°C)'));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toEqual({
      method: 'PATCH',
      path: '/api/infirmary-visits/v1',
      body: { temperature: null },
    });
  });

  describe('when a pupil is sent home', () => {
    /** The answer of the API to the change: how many parents a message gets to. */
    async function sendHome(reachedParents?: number) {
      const visits = [VISIT];
      fakeSchoolApi({
        '/api/infirmary-visits': () => ({ items: visits, total: 1, page: 1, pageSize: 25 }),
        '/api/infirmary-visits/v1': () => ({ ...VISIT, outcome: 'SENT_HOME', reachedParents }),
      });
      renderScreen(
        <>
          <InfirmaryVisitsSection canManage />
          <Toaster />
        </>,
      );
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: /^Modifier/ }));
      await user.selectOptions(screen.getByLabelText('Suite donnée'), 'SENT_HOME');
      await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }

    it('says that the parents are told', async () => {
      await sendHome(2);

      expect(screen.getByText('Passage enregistré. Un message part à 2 parents.')).toBeVisible();
      expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    });

    it('says to call the family when no message gets to them', async () => {
      await sendHome(0);

      expect(screen.getByText('Passage enregistré.')).toBeVisible();
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Aucun parent de Lina Ben Ali ne reçoit de message de Klasso. Appelez la famille.',
      );
    });

    it('says nothing of the parents when the change is no news for them', async () => {
      await sendHome();

      expect(screen.getByText('Passage enregistré.')).toBeVisible();
      expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    });
  });
});

describe('Vaccinations', () => {
  it('records a vaccine without booster: the empty date is not sent', async () => {
    const { user, writes } = openVaccinations();
    await user.click((await screen.findAllByRole('button', { name: /Ajouter/ }))[0]!);
    await choosePupil(user);
    await user.type(screen.getByLabelText('Vaccin'), 'Hépatite B');
    await user.type(screen.getByLabelText("Date d'administration"), '2026-12-23');
    await user.click(screen.getByRole('button', { name: 'Ajouter' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    const body = writes[0]!.body as Record<string, unknown>;
    expect(body).toMatchObject({ vaccineName: 'Hépatite B', administeredAt: '2026-12-23' });
    expect(body).not.toHaveProperty('nextDueAt');
  });

  it('removes a booster date that is emptied', async () => {
    const { user, writes } = openVaccinations(VACCINE);
    const row = await screen.findByRole('row', { name: /DTP 05\/01\/2026 05\/01\/2027/ });
    await user.click(within(row).getByRole('button', { name: /^Modifier/ }));
    expect(
      screen.getByRole('dialog', { name: 'Modifier la vaccination de Lina Ben Ali' }),
    ).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Élève' })).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Prochain rappel'));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({ method: 'PATCH', body: { nextDueAt: null } });
  });
});

describe('Dossiers de santé', () => {
  it('tells who writes an allergy or a diet that the kitchen reads it', async () => {
    fakeSchoolApi(fakeRegister('/api/health-records', []).routes);
    renderScreen(<HealthRecordsSection canManage />);
    const [add] = await screen.findAllByRole('button', { name: 'Nouveau dossier' });
    await userEvent.setup().click(add);

    const readByTheKitchen = 'La cantine le voit avec chaque repas de cet élève.';
    expect(screen.getByLabelText('Allergies')).toHaveAccessibleDescription(readByTheKitchen);
    expect(screen.getByLabelText('Régime alimentaire')).toHaveAccessibleDescription(
      readByTheKitchen,
    );
    expect(screen.getByLabelText('Traitements')).toHaveAccessibleDescription('');
  });

  it('shows the diet the kitchen reads without opening the record', async () => {
    const record = {
      id: 'h1',
      studentId: 's1',
      studentName: 'Lina Ben Ali',
      dietaryRestrictions: 'Sans porc',
    };
    fakeSchoolApi(fakeRegister('/api/health-records', [record]).routes);
    renderScreen(<HealthRecordsSection canManage={false} />);

    const diet = await screen.findByText('Sans porc');
    expect(diet).toHaveTextContent('Régime alimentaire : Sans porc');
  });

  it('shows whom to call, ready to be called, even when only the number is known', async () => {
    const record = {
      id: 'h1',
      studentId: 's1',
      studentName: 'Lina Ben Ali',
      emergencyContactName: null,
      emergencyContactPhone: '+216 20 111 222',
    };
    fakeSchoolApi(fakeRegister('/api/health-records', [record]).routes);
    renderScreen(<HealthRecordsSection canManage={false} />);

    const number = await screen.findByRole('link', { name: '+216 20 111 222' });
    expect(number).toHaveAttribute('href', 'tel:+21620111222');
  });
});
