import { refuse } from '@/lib/api/__tests__/fake-school-api';

type Notification = { id: string; title: string; readAt: string | null };

/** Its reader has no page about it. */
export const LEADS_NOWHERE = 'Information';

/** The notifications of one person on the server: reading them there changes what it answers. */
export function fakeNotifications(titles: string[], alreadyRead: string[] = []) {
  const items: Notification[] = titles.map((title, index) => ({
    id: `n${index + 1}`,
    title,
    readAt: alreadyRead.includes(title) ? '2026-12-01T08:00:00.000Z' : null,
  }));
  const server = { isDown: false, refusesToMark: false };
  const unread = () => items.filter((item) => !item.readAt).length;
  const read = (item: Notification) => {
    item.readAt ??= '2026-12-02T08:00:00.000Z';
  };
  const markOne = (item: Notification) => () => {
    if (server.refusesToMark) return refuse(503);
    read(item);
    return null;
  };

  return {
    server,
    unread,
    routes: {
      '/api/notifications/unread-count': () => (server.isDown ? refuse(503) : { count: unread() }),
      '/api/notifications': (url: URL) => {
        if (server.isDown) return refuse(503);
        const wanted = items.filter(
          (item) => url.searchParams.get('unreadOnly') !== 'true' || !item.readAt,
        );
        const limit = Number(url.searchParams.get('limit'));
        return {
          items: wanted.slice(0, limit).map((item) => ({
            ...item,
            type: 'ANNOUNCEMENT',
            body: `Texte de : ${item.title}`,
            destination: item.title === LEADS_NOWHERE ? null : { web: '/announcements' },
            createdAt: new Date().toISOString(),
          })),
          total: wanted.length,
          unreadCount: unread(),
        };
      },
      '/api/notifications/read-all': () => {
        if (server.refusesToMark) return refuse(503);
        items.forEach(read);
        return null;
      },
      ...Object.fromEntries(
        items.map((item) => [`/api/notifications/${item.id}/read`, markOne(item)]),
      ),
    },
  };
}
