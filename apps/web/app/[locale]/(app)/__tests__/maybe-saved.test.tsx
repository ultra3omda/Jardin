import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';

import { SupplierModal } from '../fournisseurs/create-supplier-modal';
import { FeeTypeWindow } from '../frais/types/create-fee-type-modal';

interface Creation {
  what: string;
  window: ReactElement;
  route: string;
  typed: [label: RegExp, text: string][];
  button: string;
  refused: string;
  unknown: string;
}

const stay = () => undefined;

const CREATIONS: Creation[] = [
  {
    what: 'a fee',
    window: <FeeTypeWindow onClose={stay} />,
    route: 'POST /api/billing/fee-types',
    typed: [
      [/^Nom/, 'Cantine'],
      [/^Montant/, '45'],
    ],
    button: 'Créer le frais',
    refused: "Le frais n'est pas enregistré.",
    unknown:
      'Nous ne savons pas si le frais est enregistré. Avant de recommencer, regardez la liste des frais.',
  },
  {
    what: 'a supplier',
    window: <SupplierModal onClose={stay} />,
    route: 'POST /api/suppliers',
    typed: [[/^Nom/, 'Papeterie centrale']],
    button: 'Ajouter le fournisseur',
    refused: "Le fournisseur n'est pas ajouté.",
    unknown:
      'Nous ne savons pas si le fournisseur est enregistré. Avant de recommencer, regardez la liste des fournisseurs.',
  },
];

async function create({ window, route, typed, button }: Creation, answer: () => unknown) {
  fakeSchoolRoutes({ [route]: answer, 'GET /api/classes': () => ({ items: [], total: 0 }) });
  renderScreen(window);
  for (const [label, text] of typed) {
    await userEvent.type(screen.getByRole('textbox', { name: label }), text);
  }
  await userEvent.click(screen.getByRole('button', { name: button }));
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

/** The API takes a second one of the same name: who is told that it failed creates it twice. */
describe.each(CREATIONS)('$what that is created', (creation) => {
  it('may be saved or not when no answer came: the window says where to look', async () => {
    await create(creation, () => {
      throw new TypeError('Failed to fetch');
    });

    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(creation.unknown));
  });

  it('is not saved when the API refused it', async () => {
    await create(creation, () => refuseWith(400, 'ANY'));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(creation.refused));
  });
});
