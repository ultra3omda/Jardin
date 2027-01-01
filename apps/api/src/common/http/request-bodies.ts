import type { NestExpressApplication } from '@nestjs/platform-express';

/** Neither the site, the phones nor the bank compress what they send. */
const AS_SENT = { inflate: false };

/**
 * How the API reads the body of a request: JSON and forms, as they are sent. A compressed body
 * is refused (415) before anything tries to read it, so nothing is left decompressing a
 * request that has already been answered.
 *
 * To call before the application starts listening: Nest then leaves its own readers out.
 */
export function readRequestBodies(app: NestExpressApplication): void {
  app.useBodyParser('json', AS_SENT);
  app.useBodyParser('urlencoded', { ...AS_SENT, extended: true });
}
