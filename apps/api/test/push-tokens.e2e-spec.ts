/**
 * Whose notifications a phone displays. A phone has one token; the people of a
 * school take turns on it, and rarely sign out first.
 */
import { UserRole, type User } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExpoPushService } from '../src/common/push/expo-push.service';
import { TenantContextService } from '../src/common/tenant/tenant-context.service';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

const NEW_PASSWORD = 'Another-Secret-2026';
/** Enough rounds for a race between two requests to show up. */
const RACE_ROUNDS = 8;

describe('Push tokens (e2e)', () => {
  let harness: AccountsHarness;
  let mother: User;
  let teacher: User;
  let phones = 0;

  beforeAll(async () => {
    harness = await AccountsHarness.start('push-tokens');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    const school = await harness.createSchool();
    mother = await harness.createAccount(school.id, UserRole.PARENT);
    teacher = await harness.createAccount(school.id, UserRole.TEACHER);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function newPhone(): string {
    phones += 1;
    return `ExponentPushToken[${harness.scope}-${phones}]`;
  }

  async function register(accessToken: string, token: string): Promise<number> {
    const res = await harness.http
      .put('/api/users/me/push-token')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ token });
    return res.status;
  }

  async function signInOn(phone: string, user: User): Promise<void> {
    const { accessToken } = await harness.login(user);
    expect(await register(accessToken, phone)).toBe(204);
  }

  async function phoneOf(user: User): Promise<string | null> {
    const row = await harness.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    return row.expoPushToken;
  }

  it('leave the previous user of the phone', async () => {
    const phone = newPhone();
    await signInOn(phone, mother);

    await signInOn(phone, teacher);

    expect(await phoneOf(mother)).toBeNull();
    expect(await phoneOf(teacher)).toBe(phone);
  });

  it('do not disturb the phones of the others', async () => {
    const [hers, theirs] = [newPhone(), newPhone()];
    await signInOn(hers, mother);

    await signInOn(theirs, teacher);
    await signInOn(theirs, teacher);

    expect([await phoneOf(mother), await phoneOf(teacher)]).toEqual([hers, theirs]);
  });

  it('have one owner, whoever registers at the same moment', async () => {
    const [hers, theirs] = [await harness.login(mother), await harness.login(teacher)];
    for (let round = 0; round < RACE_ROUNDS; round += 1) {
      const phone = newPhone();

      const statuses = await Promise.all([
        register(hers.accessToken, phone),
        register(theirs.accessToken, phone),
      ]);

      expect(statuses).toEqual([204, 204]);
      expect(await harness.prisma.user.count({ where: { expoPushToken: phone } })).toBe(1);
    }
  });

  it('are refused when they are not Expo tokens', async () => {
    const { accessToken } = await harness.login(mother);

    const statuses: number[] = [];
    for (const token of ['garbage', 'FCM[abc]', 'ExponentPushToken[]', `Expo${newPhone()}`]) {
      statuses.push(await register(accessToken, token));
    }

    expect(statuses).toEqual([400, 400, 400, 400]);
    expect(await phoneOf(mother)).toBeNull();
    expect(await register(accessToken, `ExpoPushToken[${harness.scope}]`)).toBe(204);
  });

  it('are forgotten with the sessions when the password changes', async () => {
    await signInOn(newPhone(), mother);
    const { accessToken } = await harness.login(mother);

    await harness.http
      .post('/api/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: FIXTURE_PASSWORD, newPassword: NEW_PASSWORD })
      .expect(204);

    expect(await phoneOf(mother)).toBeNull();
  });

  it('are forgotten once the app is gone from the phone, whoever finds out', async () => {
    const phone = newPhone();
    await signInOn(phone, teacher);
    const gone = { status: 'error', details: { error: 'DeviceNotRegistered' } };
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response(JSON.stringify({ data: [gone] }), { status: 200 })),
    );
    const context = {
      tenantId: mother.tenantId,
      userId: mother.id,
      role: mother.role,
      skipTenantFilter: false,
    };

    await harness.moduleRef
      .get(TenantContextService)
      .run(context, () =>
        harness.moduleRef
          .get(ExpoPushService)
          .send({ tenantId: context.tenantId!, to: phone, title: 'Titre', body: 'Texte' }),
      );

    expect(await phoneOf(teacher)).toBeNull();
  });
});
