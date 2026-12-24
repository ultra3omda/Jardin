/** One school of a sales agent: what is known of it, and its signed contract. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Linking, Platform } from 'react-native';

import OrganizationDetailScreen from '@/app/(app)/commercial/[id]';
import type { OrganizationSummary } from '@/lib/api/commercial';
import texts from '@/lib/i18n/locales/fr';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { anOrganization, SALES_AGENT } from './support/an-organization';
import { backToFrench, openFor, type Routes } from './support/in-language';

const ORGANIZATION = 'GET /api/commercial/organizations/jasmins';
const CONTRACT = 'GET /api/commercial/organizations/jasmins/contract';
const OPEN_CONTRACT = 'Ouvrir le contrat signé';

const openSchool = (overrides: Partial<OrganizationSummary> = {}, routes: Routes = {}) =>
  openFor({ language: 'fr', user: SALES_AGENT }, <OrganizationDetailScreen />, {
    [ORGANIZATION]: () => json(200, anOrganization(overrides)),
    ...routes,
  });

const A_CONTRACT = () => json(200, { url: 'https://files.test/c.pdf', fileName: 'c.pdf' });
const browserOpens = () => jest.spyOn(Linking, 'openURL').mockResolvedValue(true);

beforeEach(() => visit('/commercial/jasmins', { id: 'jasmins' }));
afterEach(async () => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  await backToFrench();
});

describe('A school of a sales agent', () => {
  it('is described in words, not in codes', async () => {
    const screen = await openSchool({ type: 'MIXED', contractsCount: 2 });

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Les Jasmins',
        'Statut',
        'Ouverte',
        "Code de l'établissement",
        'les-jasmins',
        'Type',
        "Jardin d'enfants et école primaire",
        'Direction',
        'Direction active',
        'Contrats',
        '2',
      ]),
    );
    expect(screen.byRole('header').children).toEqual(['Les Jasmins']);
    expect(screen.texts().join('\n')).not.toMatch(/slug|admin|mixte/i);
  });

  it('can be asked for again when it did not come', async () => {
    let isDown = true;
    const screen = await openSchool(
      {},
      { [ORGANIZATION]: () => (isDown ? json(400, {}) : json(200, anOrganization())) },
    );
    expect(screen.texts()).toContain("Impossible de charger l'organisation.");

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.texts()).toContain('Les Jasmins');
  });

  it.each([
    [404, 'ORGANIZATION_NOT_FOUND', "Cet établissement n'existe pas ou n'existe plus."],
    [403, 'ORGANIZATION_NOT_OWNED', "Cet établissement est suivi par quelqu'un d'autre."],
  ])('that they cannot see is not asked for again (%i)', async (status, code, words) => {
    const screen = await openSchool(
      {},
      { [ORGANIZATION]: () => json(status, { code, message: 'Refusé.' }) },
    );

    expect(screen.texts()).toEqual([words]);
    expect(screen.allByRole('button')).toHaveLength(0);
  });
});

describe('The signed contract', () => {
  it.each(['android', 'ios', 'web'] as const)('opens in the browser (%s)', async (system) => {
    jest.replaceProperty(Platform, 'OS', system);
    const opened = browserOpens();
    const screen = await openSchool({}, { [CONTRACT]: A_CONTRACT });

    await screen.press(OPEN_CONTRACT);

    expect(opened).toHaveBeenCalledWith('https://files.test/c.pdf');
    expect(screen.allByRole('alert')).toHaveLength(0);
  });

  it('says that a phone has no browser to open it with', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no activity found'));
    const screen = await openSchool({}, { [CONTRACT]: A_CONTRACT });

    await screen.press(OPEN_CONTRACT);

    expect(screen.allByRole('alert')).toHaveLength(1);
    expect(screen.texts()).toContain(texts.common.noBrowser);
  });

  it.each([
    ['is no longer there', 404, { code: 'CONTRACT_NOT_FOUND', message: 'Aucun contrat.' }],
    ['cannot be fetched', 503, {}],
  ])('says why it did not open when it %s', async (_when, status, refusal) => {
    const opened = browserOpens();
    const screen = await openSchool({}, { [CONTRACT]: () => json(status, refusal) });

    await screen.press(OPEN_CONTRACT);

    expect(screen.allByRole('alert')).toHaveLength(1);
    expect(screen.texts()).toContain(
      status === 404
        ? 'Ce contrat est introuvable.'
        : 'Le serveur ne répond pas correctement. Réessayez dans quelques instants.',
    );
    expect(opened).not.toHaveBeenCalled();
  });

  it('is not mentioned when there is none', async () => {
    const screen = await openSchool({ contractsCount: 0 });

    expect(screen.texts().join('\n')).not.toContain('contrat signé');
  });
});
