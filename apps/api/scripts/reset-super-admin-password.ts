/**
 * Ops helper — gives the platform its access back: the seed never sets a password
 * that anybody knows on the super-admin account. The account is created when it
 * is missing. Every device is signed out and the change is written in the journal.
 *
 * On the server it is run by `deploy/bin/maintenance.sh`, whose output ends in a
 * public log: always choose the password there. Without one, a password is made up
 * and printed, once: only do that in a terminal of your own. A password made of
 * spaces is a slip, not a password left out: it is refused.
 *
 * Usage (from apps/api, DATABASE_URL set):
 *   SUPER_ADMIN_NEW_PASSWORD=… pnpm exec tsx scripts/reset-super-admin-password.ts
 *
 * SUPER_ADMIN_NEW_PASSWORD: 12 characters at least.
 * SUPER_ADMIN_EMAIL: the address of the account, the platform's own by default.
 */
import { randomBytes } from 'node:crypto';

import { resetSuperAdminPassword } from '../src/admin/maintenance/passwords';
import { runMaintenance } from '../src/admin/maintenance/tools';
import { PLATFORM_SUPER_ADMIN_EMAIL } from '../src/common/seed/platform-super-admin';

const GENERATED_PASSWORD_BYTES = 18;

// The form that starts this script sends an empty text for what was left out.
const email = process.env.SUPER_ADMIN_EMAIL?.trim() || PLATFORM_SUPER_ADMIN_EMAIL;
const typed = process.env.SUPER_ADMIN_NEW_PASSWORD;

void runMaintenance(async (tools) => {
  const password = typed
    ? typed.trim()
    : randomBytes(GENERATED_PASSWORD_BYTES).toString('base64url');
  const { accountId, isNew } = await resetSuperAdminPassword(tools, { email, password });
  return [
    isNew
      ? `Compte super-admin ${accountId} créé.`
      : `Mot de passe changé pour le compte super-admin ${accountId}. Tous ses appareils sont déconnectés.`,
    ...(typed ? [] : [`Mot de passe : ${password}`, 'Notez-le : il ne sera plus affiché.']),
  ];
});
