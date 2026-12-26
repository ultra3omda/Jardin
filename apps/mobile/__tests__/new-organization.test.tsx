/** A sales agent registers a school and invites the person who will run it. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { semantic } from '@klasso/ui-mobile';
import { contrastRatio } from '@klasso/ui-mobile/src/tokens/contrast';
import { Platform, Switch, Vibration, type SwitchProps } from 'react-native';

import NewOrganizationScreen from '@/app/(app)/commercial/new';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { json, type ApiCall } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import type { Screen } from '@/lib/test-utils/render';
import { anOrganization, SALES_AGENT } from './support/an-organization';
import { backToFrench, openFor } from './support/in-language';

const ORGANIZATIONS = 'POST /api/commercial/organizations';
const CREATE = "Créer l'organisation";
const NAME = "Nom de l'établissement";
const CODE = "Code de l'établissement";
const BY_EMAIL = "Envoyer l'invitation par e-mail";
const LINK = 'https://klasso.test/fr/register?token=abc';

const created = (inviteEmailSent: boolean) =>
  json(201, {
    organization: anOrganization({ status: 'PENDING_ONBOARDING', inviteStatus: 'pending' }),
    // Late in the evening for the server, already the day after for the school.
    invite: { id: 'i1', url: LINK, expiresAt: '2026-12-30T23:30:00.000Z' },
    inviteEmailSent,
  });

async function openForm(answer: () => Response = () => created(true)) {
  const sent: ApiCall[] = [];
  const screen = await openFor({ language: 'fr', user: SALES_AGENT }, <NewOrganizationScreen />, {
    [ORGANIZATIONS]: (call) => {
      sent.push(call);
      return answer();
    },
  });
  return { screen, sent };
}

async function fillIn(screen: Screen) {
  await screen.type(NAME, ' Les Jasmins ');
  await screen.type('E-mail', ' amel@jasmins.test ');
  await screen.type('Prénom', ' Amel ');
  await screen.type('Nom', ' Ben Salah ');
}

const switchOf = (screen: Screen) => screen.byRole('switch', BY_EMAIL);
const codeOf = (screen: Screen) => screen.field(CODE).props.value;

beforeEach(() => visit('/commercial/new'));
afterEach(async () => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  await backToFrench();
});

/** What the hand is told, on the phones that have a motor for it. */
function pulses() {
  jest.replaceProperty(Platform, 'OS', 'android');
  return jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
}

const turnOff = (screen: Screen) => {
  const { onChange } = switchOf(screen).props as { onChange: (event: object) => void };
  return screen.run(() => onChange({ nativeEvent: { value: false } }));
};

describe('The code of a new school', () => {
  it('follows the name, until somebody writes their own', async () => {
    const { screen } = await openForm();

    await screen.type(NAME, 'École du Sacré-Cœur n° 2');
    expect(codeOf(screen)).toBe('ecole-du-sacre-coeur-n-2');

    await screen.type(CODE, 'sacre-coeur');
    await screen.type(NAME, 'École du Sacré-Cœur');
    expect(codeOf(screen)).toBe('sacre-coeur');
  });

  it('follows the name again once it is emptied', async () => {
    const { screen } = await openForm();

    await screen.type(CODE, 'sacre-coeur');
    await screen.type(CODE, '');
    await screen.type(NAME, 'Les Oliviers');

    expect(codeOf(screen)).toBe('les-oliviers');
  });

  it('is left to the agent when the name has no Latin letter', async () => {
    const { screen } = await openForm();

    await screen.type(NAME, 'روضة الياسمين');

    expect(codeOf(screen)).toBe('');
  });
});

describe('A new school', () => {
  it('is not sent before each field is right, and each one says what it needs', async () => {
    const { screen, sent } = await openForm();
    await screen.type('E-mail', 'amel');

    await screen.press(CREATE);

    expect(sent).toHaveLength(0);
    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        "Indiquez le nom de l'établissement, en deux caractères au moins.",
        'De 3 à 63 caractères : des lettres minuscules sans accent, des chiffres et des tirets.',
        "Vérifiez l'adresse e-mail.",
        'Prénom requis',
        'Nom requis',
      ]),
    );

    await screen.type('Prénom', 'Amel');
    expect(screen.texts()).not.toContain('Prénom requis');
  });

  it('has a switch that is seen on the page, on or off', async () => {
    const { screen } = await openForm();

    const { trackColor } = screen.root.findByType(Switch).props as SwitchProps;

    const seen = [trackColor?.true, trackColor?.false].map((track) =>
      contrastRatio(String(track), semantic.page),
    );
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(3);
  });

  it('is sent once, however often the button is pressed', async () => {
    const { screen, sent } = await openForm();
    await fillIn(screen);

    await pressTwice(screen, CREATE);

    expect(sent.map(({ body }) => body)).toEqual([
      {
        name: 'Les Jasmins',
        slug: 'les-jasmins',
        type: 'PRIMARY_SCHOOL',
        adminEmail: 'amel@jasmins.test',
        adminFirstName: 'Amel',
        adminLastName: 'Ben Salah',
        sendInviteEmail: true,
      },
    ]);
  });

  it.each([
    [
      409,
      'SLUG_TAKEN',
      'Ce code est déjà utilisé par un autre établissement. Choisissez-en un autre.',
    ],
    [400, 'SLUG_RESERVED', 'Ce code est réservé à Klasso. Choisissez-en un autre.'],
  ])('says in its own words that its code cannot be used (%i)', async (status, code, words) => {
    const { screen } = await openForm(() =>
      json(status, { code, message: 'Le slug "les-jasmins" est déjà utilisé.' }),
    );
    await fillIn(screen);

    await screen.press(CREATE);

    expect(screen.allByRole('alert')).toHaveLength(1);
    expect(screen.texts()).toContain(words);
    expect(screen.texts().join('\n')).not.toContain('slug');
    expect(codeOf(screen)).toBe('les-jasmins');

    await screen.type(CODE, 'jasmins-de-sousse');
    expect(screen.texts()).not.toContain(words);
    expect(screen.allByRole('alert')).toHaveLength(0);
  });

  it('says why it was refused for another reason', async () => {
    const { screen } = await openForm(() => json(503, {}));
    await fillIn(screen);

    await screen.press(CREATE);

    expect(screen.texts()).toContain(
      'Le serveur ne répond pas correctement. Réessayez dans quelques instants.',
    );
  });
});

describe('Once the school is created', () => {
  it('the link is shown with whom it is for and until when it works', async () => {
    const { screen } = await openForm();
    await fillIn(screen);

    await screen.press(CREATE);

    expect(screen.byRole('header').children).toEqual(['Organisation créée']);
    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        "Les Jasmins ouvrira dès que son directeur aura répondu à l'invitation.",
        "L'invitation est partie à amel@jasmins.test.",
        "Lien d'invitation",
        LINK,
        "Valable jusqu'au 31/12/2026. Ne le donnez qu'à cette personne.",
      ]),
    );

    await screen.press('Terminé');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('says that the email did not leave, and who the link is for', async () => {
    const { screen } = await openForm(() => created(false));
    await fillIn(screen);

    await screen.press(CREATE);

    expect(screen.texts()).toContain(
      "L'e-mail d'invitation n'est pas parti. Transmettez vous-même ce lien à amel@jasmins.test.",
    );
  });

  it('does not speak of a failure when no email was asked for', async () => {
    const { screen, sent } = await openForm(() => created(false));
    await fillIn(screen);
    await turnOff(screen);

    await screen.press(CREATE);

    expect(sent[0]?.body).toMatchObject({ sendInviteEmail: false });
    expect(screen.texts()).toContain('Transmettez vous-même ce lien à amel@jasmins.test.');
  });

  it('is told to the hand once, and the choice of the switch before it', async () => {
    const { screen } = await openForm();
    const pulse = pulses();
    await fillIn(screen);
    expect(pulse).not.toHaveBeenCalled();

    await turnOff(screen);
    await screen.press(CREATE);

    // A selection, then a success.
    expect(pulse.mock.calls).toEqual([[10], [20]]);
  });

  it('is not told to the hand when the school was refused', async () => {
    const { screen } = await openForm(() => json(503, {}));
    const pulse = pulses();
    await fillIn(screen);

    await screen.press(CREATE);

    expect(pulse).not.toHaveBeenCalled();
  });
});
