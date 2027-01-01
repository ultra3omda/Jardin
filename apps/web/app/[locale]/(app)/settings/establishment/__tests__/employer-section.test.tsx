import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { EmployerProfile } from '@/lib/api/legal-files';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { useToastStore } from '@/lib/ui/use-toast';

import { EmployerSection } from '../employer-section';

const EMPLOYER = '/api/hr/employer';
const NOTHING: EmployerProfile = {
  legalName: null,
  legalRepresentative: null,
  cnssNumber: null,
  cnssOperationCode: null,
  workAccidentRate: null,
  weeklyHours: null,
  sectorAgreement: null,
  owesTrainingTax: null,
  owesHousingFund: null,
  payDay: null,
  missing: [
    'legalName',
    'address',
    'cnssNumber',
    'workAccidentRate',
    'weeklyHours',
    'owesTrainingTax',
    'owesHousingFund',
  ],
};

/** Keeps what it is sent, as the API does; only the address is still missing then. */
function open(first: EmployerProfile = NOTHING, refusal?: ReturnType<typeof refuse>) {
  let kept = first;
  const sent: object[] = [];
  fakeSchoolApi({
    [EMPLOYER]: (_url, init) => {
      if (init?.method !== 'PATCH') return kept;
      const changes = JSON.parse(String(init.body)) as object;
      sent.push(changes);
      return refusal ?? (kept = { ...kept, ...changes, missing: ['address'] });
    },
  });
  renderScreen(
    <>
      <EmployerSection />
      <Toaster />
    </>,
  );
  return sent;
}

const rate = () => screen.findByLabelText("Taux d'accident du travail (%)");
const save = async () =>
  userEvent.click(screen.getByRole('button', { name: 'Enregistrer ces informations' }));

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useToastStore.getState().clear();
});
afterEach(closeSchool);

describe('the school as an employer', () => {
  it('says what is missing, and sends the rate as it is kept', async () => {
    const sent = open();
    await userEvent.type(await rate(), '0,55');
    expect(screen.getByText(/^raison sociale, adresse de l'établissement/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Raison sociale'), 'El Amal SARL');
    await userEvent.type(screen.getByLabelText("Numéro CNSS de l'employeur"), '12345678-90');
    await userEvent.selectOptions(screen.getByLabelText('Durée légale du travail'), '40');
    await userEvent.selectOptions(screen.getByLabelText(/TFP/), 'Oui');
    await userEvent.selectOptions(screen.getByLabelText(/FOPROLOS/), 'Non');
    await save();

    expect(
      await screen.findByText("Informations de l'employeur enregistrées."),
    ).toBeInTheDocument();
    expect(sent).toEqual([
      {
        legalName: 'El Amal SARL',
        cnssNumber: '1234567890',
        workAccidentRate: 55,
        weeklyHours: 40,
        owesTrainingTax: true,
        owesHousingFund: false,
      },
    ]);
    expect(await rate()).toHaveValue('0,55');
    expect(
      screen.getByText("adresse de l'établissement (dans les coordonnées)"),
    ).toBeInTheDocument();
  });

  it('only sends what is changed afterwards, and empties what is emptied', async () => {
    const sent = open({ ...NOTHING, workAccidentRate: 50, owesTrainingTax: true, payDay: 28 });
    await userEvent.clear(await rate());
    await userEvent.selectOptions(screen.getByLabelText(/TFP/), 'Non précisé');
    await save();

    await waitFor(() => expect(sent).toEqual([{ workAccidentRate: null, owesTrainingTax: null }]));
  });

  it('explains what cannot be, before it is sent', async () => {
    const sent = open();
    await userEvent.type(await rate(), '0,555');
    await userEvent.type(screen.getByLabelText('Jour de paie dans le mois'), '32');
    await save();

    expect(await screen.findByText('Ce taux a deux décimales au plus.')).toBeInTheDocument();
    expect(screen.getByText('Écrivez 31 ou moins.')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('keeps what was typed when it is not saved', async () => {
    open(NOTHING, refuse(503));
    await userEvent.type(await screen.findByLabelText('Raison sociale'), 'El Amal');
    await save();

    expect(
      await screen.findByText("Les informations de l'employeur ne sont pas enregistrées."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Raison sociale')).toHaveValue('El Amal');
  });
});

readsInArabic('The school as an employer', {
  role: 'SCHOOL_ADMIN',
  routes: { [EMPLOYER]: () => NOTHING },
  page: () => <EmployerSection />,
});
