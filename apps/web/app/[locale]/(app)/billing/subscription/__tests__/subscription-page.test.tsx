import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import SubscriptionPage from '../page';

const RETURN = '/api/payments/return';
const MINE = '/api/subscriptions/me';
const ORDER = 'SUBabc123';

const plan = (overrides: object = {}) => ({
  id: 'sub-1',
  planCode: 'pro-annual',
  planName: 'Pro annuel',
  status: 'ACTIVE',
  currentPeriodEnd: '2027-12-24T10:00:00.000Z',
  ...overrides,
});
const NO_PLAN = plan({
  id: null,
  planCode: null,
  planName: null,
  status: null,
  currentPeriodEnd: null,
});

const NO_PLAN_SAID = "Votre établissement n'a pas encore d'abonnement.";

const said = (status: string) => ({ orderNumber: ORDER, status });

/** The page the bank sends back to, once a payment is made, refused or given up. */
function comeBack(answer: () => unknown, mine: () => unknown = () => plan()) {
  const requested = fakeSchoolApi({ [RETURN]: answer, [MINE]: mine });
  renderScreen(<SubscriptionPage searchParams={{ order: ORDER }} />);
  return requested;
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('coming back from the bank', () => {
  it('asks the API whether the payment went through, and says until when the plan runs', async () => {
    const requested = comeBack(() => said('PAID'));

    expect(await screen.findByRole('heading', { name: 'Paiement reçu' })).toBeInTheDocument();
    expect(requested).toContain(`${RETURN}?orderNumber=${ORDER}`);
    expect(await screen.findByText('Pro annuel')).toBeInTheDocument();
    expect(screen.getByText('24/12/2027')).toBeInTheDocument();
  });

  it('reads the plan only once the payment is known: before, it is still the old one', async () => {
    const asked: string[] = [];
    comeBack(
      () => {
        asked.push('payment');
        return said('PAID');
      },
      () => {
        asked.push('plan');
        return plan();
      },
    );

    await screen.findByText('Pro annuel');
    expect(asked).toEqual(['payment', 'plan']);
  });

  it('says that a refused payment changed nothing', async () => {
    comeBack(
      () => said('FAILED'),
      () => NO_PLAN,
    );

    expect(await screen.findByRole('heading', { name: 'Paiement refusé' })).toBeInTheDocument();
    expect(await screen.findByText(NO_PLAN_SAID)).toBeInTheDocument();
    expect(screen.queryByText('Paiement reçu')).toBeNull();
  });

  it('says that a payment was given back', async () => {
    comeBack(
      () => said('REFUNDED'),
      () => NO_PLAN,
    );

    expect(await screen.findByRole('heading', { name: 'Paiement remboursé' })).toBeInTheDocument();
    expect(await screen.findByText(NO_PLAN_SAID)).toBeInTheDocument();
  });

  it('can ask again while the bank has not answered, and shows the plan that follows', async () => {
    let answers = 0;
    let isPaid = false;
    comeBack(
      () => {
        answers += 1;
        isPaid = answers > 1;
        return said(isPaid ? 'PAID' : 'PENDING');
      },
      () => (isPaid ? plan() : NO_PLAN),
    );
    expect(await screen.findByText(/sans payer une seconde fois\.$/)).toBeInTheDocument();
    await screen.findByText(NO_PLAN_SAID);

    await userEvent.click(screen.getByRole('button', { name: 'Vérifier de nouveau' }));

    expect(await screen.findByRole('heading', { name: 'Paiement reçu' })).toBeInTheDocument();
    expect(await screen.findByText('Pro annuel')).toBeInTheDocument();
  });

  it('does not take a bank that cannot be reached for a refusal', async () => {
    comeBack(() => refuse(502, { code: 'PAYMENT_GATEWAY_FAILED' }));

    expect(await screen.findByText('Impossible de vérifier le paiement.')).toBeInTheDocument();
    expect(screen.queryByText('Paiement refusé')).toBeNull();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });

  it('says that an order is not known, and whom to write to', async () => {
    comeBack(() => refuse(404, { code: 'TRANSACTION_NOT_FOUND' }));

    expect(
      await screen.findByRole('heading', { name: 'Paiement introuvable' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/support@klasso\.tn/)).toBeInTheDocument();
  });
});

describe('the subscription, opened without an order', () => {
  it('asks nothing of the bank', async () => {
    const requested = fakeSchoolApi({ [MINE]: () => plan({ status: 'PAST_DUE' }) });
    renderScreen(<SubscriptionPage searchParams={{}} />);

    expect(await screen.findByText('Terminé')).toBeInTheDocument();
    await waitFor(() => expect(requested).toEqual([MINE]));
  });

  it('says whom to write to when the school has none', async () => {
    fakeSchoolApi({ [MINE]: () => NO_PLAN });
    renderScreen(<SubscriptionPage searchParams={{}} />);

    expect(await screen.findByText(NO_PLAN_SAID)).toBeInTheDocument();
    expect(screen.getByText(/^Pour en prendre un, écrivez à/)).toBeInTheDocument();
    const address = screen.getByRole('link', { name: 'support@klasso.tn' });
    expect(address).toHaveAttribute('href', 'mailto:support@klasso.tn');
  });

  it('is not said to be missing when it could not be loaded, and can be asked for again', async () => {
    let isUp = false;
    fakeSchoolApi({ [MINE]: () => (isUp ? plan() : refuse(503)) });
    renderScreen(<SubscriptionPage searchParams={{}} />);

    expect(await screen.findByText('Impossible de charger votre abonnement.')).toBeInTheDocument();
    expect(screen.queryByText(NO_PLAN_SAID)).toBeNull();

    isUp = true;
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Pro annuel')).toBeInTheDocument();
  });
});

readsInArabic('a school without a subscription', {
  role: 'SCHOOL_ADMIN',
  page: () => <SubscriptionPage searchParams={{}} />,
  routes: { [MINE]: () => NO_PLAN },
});

readsInArabic('the return from the bank', {
  role: 'SCHOOL_ADMIN',
  page: () => <SubscriptionPage searchParams={{ order: ORDER }} />,
  routes: {
    [RETURN]: () => said('PENDING'),
    [MINE]: () => plan({ planName: 'السنوية', status: 'TRIALING' }),
  },
});

describe('what the page means, beside what it says', () => {
  it.each([
    ['PAID', 'Paiement reçu', 'positive'],
    ['FAILED', 'Paiement refusé', 'negative'],
    ['PENDING', 'Paiement pas encore confirmé', 'caution'],
    ['REFUNDED', 'Paiement remboursé', 'neutral'],
  ])(
    'draws the answer %s of the bank with the shape of its meaning',
    async (status, title, meaning) => {
      comeBack(() => said(status));

      const answer = (await screen.findByRole('heading', { name: title })).closest('section');
      expect(answer).toHaveAttribute('role', 'status');
      expect(answer).toHaveAttribute('data-status', meaning);
      expect(answer!.querySelector('svg')).not.toBeNull();
    },
  );

  it.each([
    ['ACTIVE', 'En cours', 'positive'],
    ['TRIALING', "Période d'essai", 'info'],
    ['PAST_DUE', 'Terminé', 'negative'],
    ['CANCELED', 'Arrêté', 'neutral'],
  ])('shows the state %s of the plan as a status', async (status, word, meaning) => {
    fakeSchoolApi({ [MINE]: () => plan({ status }) });
    renderScreen(<SubscriptionPage searchParams={{}} />);

    expect(await screen.findByText(word)).toHaveAttribute('data-status', meaning);
  });
});
