/**
 * Ops helper — gives the director of a school a new password, for instance after
 * an import, which opens accounts with a password nobody knows. Every device is
 * signed out and the change is written in the journal of the school.
 *
 * It only touches an open account that is already a director's. To appoint
 * somebody else, invite them from the page of the school in the admin console.
 *
 * On the server it is run by `deploy/bin/maintenance.sh`, whose output ends in a
 * public log: it prints the id of the account, never the address nor the password.
 *
 * Usage (from apps/api, DATABASE_URL set; 12 characters at least):
 *   ADMIN_PASSWORD=… pnpm exec tsx scripts/set-tenant-admin-password.ts --slug <slug> --email <email>
 */
import { setDirectorPassword } from '../src/admin/maintenance/passwords';
import { runMaintenance } from '../src/admin/maintenance/tools';

const args = process.argv.slice(2);
const argument = (name: string): string =>
  args.includes(name) ? (args[args.indexOf(name) + 1] ?? '') : '';

void runMaintenance(async (tools) => {
  const { accountId } = await setDirectorPassword(tools, {
    slug: argument('--slug'),
    email: argument('--email'),
    password: process.env.ADMIN_PASSWORD ?? '',
  });
  return [`Mot de passe changé pour le compte ${accountId}. Tous ses appareils sont déconnectés.`];
});
