/** The password of the demo accounts, which nobody needs to open the demo. */
import { randomBytes } from 'node:crypto';

import * as bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;
const SHORTEST_PASSWORD = 12;
const RANDOM_BYTES = 18;

/**
 * `DEMO_PASSWORD` when the team wants to sign in with an address; otherwise one that
 * is thrown away. Never printed: these accounts are open to everybody by the buttons.
 */
export async function demoPasswordHash(
  env: { DEMO_PASSWORD?: string } = process.env,
): Promise<string> {
  const chosen = env.DEMO_PASSWORD?.trim() ?? '';
  const password =
    chosen.length >= SHORTEST_PASSWORD ? chosen : randomBytes(RANDOM_BYTES).toString('base64url');
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}
