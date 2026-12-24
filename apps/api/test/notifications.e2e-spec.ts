/** The notifications of a person, read over HTTP against the real database. */
import { createId } from '@paralleldrive/cuid2';
import { NotificationType, UserRole, type User } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

describe('Notifications (e2e)', () => {
  let api: AccountsHarness;

  beforeAll(async () => {
    api = await AccountsHarness.start('notifications');
  });

  afterAll(() => api.stop());

  const tokenOf = async (user: User) => (await api.login(user)).accessToken;
  const get = (path: string, token: string) =>
    api.http.get(`/api/notifications${path}`).auth(token, { type: 'bearer' });

  describe('of someone who belongs to no school', () => {
    it.each([UserRole.COMMERCIAL, UserRole.SUPER_ADMIN])('are none (%s)', async (role) => {
      const token = await tokenOf(await api.createAccount(null, role));

      expect(await get('/unread-count', token)).toMatchObject({ status: 200, body: { count: 0 } });
      expect(await get('', token)).toMatchObject({
        status: 200,
        body: { items: [], total: 0, unreadCount: 0 },
      });
      const allRead = await api.http
        .post('/api/notifications/read-all')
        .auth(token, { type: 'bearer' });
      expect(allRead.status).toBe(204);
    });
  });

  it('are all listed, or only the unread ones when asked', async () => {
    const school = await api.createSchool();
    const parent = await api.createAccount(school.id, UserRole.PARENT);
    const token = await tokenOf(parent);
    const notification = (title: string, readAt: Date | null) => ({
      id: createId(),
      tenantId: school.id,
      userId: parent.id,
      type: NotificationType.ANNOUNCEMENT,
      title,
      body: 'Texte',
      readAt,
    });
    await api.prisma.notification.createMany({
      data: [notification('Lue', new Date()), notification('Non lue', null)],
    });
    const titles = async (query: string) =>
      (await get(query, token)).body.items.map((item: { title: string }) => item.title).sort();

    expect(await titles('')).toEqual(['Lue', 'Non lue']);
    expect(await titles('?unreadOnly=false')).toEqual(['Lue', 'Non lue']);
    expect(await titles('?unreadOnly=true')).toEqual(['Non lue']);
  });
});
