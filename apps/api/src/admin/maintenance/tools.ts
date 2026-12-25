import { ConfigService } from '@nestjs/config';

import { AccountSessionsService } from '../../auth/core/account-sessions.service';
import { LiveConnectionsService } from '../../auth/core/live-connections.service';
import { PasswordLinksService } from '../../auth/core/password-links.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';

/** What the scripts of `apps/api/scripts` need of the application, which they run without. */
export interface MaintenanceTools {
  prisma: PrismaService;
  sessions: AccountSessionsService;
  passwordLinks: PasswordLinksService;
  /** Stands for the author in the journal: whoever runs a script is not signed in. */
  operator: string;
}

const UNKNOWN_OPERATOR = 'maintenance';

/** Nobody is signed in there: queries are not tied to a school, each has to name its own. */
export function openMaintenance(): MaintenanceTools {
  const tenantContext = new TenantContextService();
  const config = new ConfigService();
  const prisma = new PrismaService(tenantContext);
  return {
    prisma,
    sessions: new AccountSessionsService(
      prisma,
      config,
      new LiveConnectionsService(),
      tenantContext,
    ),
    passwordLinks: new PasswordLinksService(prisma, config),
    // Given by the form of GitHub that starts a script, not by somebody at a terminal.
    operator: process.env.OPERATOR?.trim() || UNKNOWN_OPERATOR,
  };
}

/** Why a script did nothing, in words that can be read by anybody. */
export class MaintenanceRefusal extends Error {}

/**
 * Runs the work of a script and prints the lines it returns. That output ends in
 * a public log, so only our own refusals are printed as they are: the message of
 * a database error can quote a row, or the address of the server.
 */
export async function runMaintenance(
  work: (tools: MaintenanceTools) => Promise<string[]>,
): Promise<void> {
  const tools = openMaintenance();
  try {
    process.stdout.write(`${(await work(tools)).join('\n')}\n`);
  } catch (error) {
    const { name, message, code = '' } = error as Error & { code?: string };
    const reason = error instanceof MaintenanceRefusal ? message : `Échec : ${name} ${code}`.trim();
    process.stderr.write(`${reason}\n`);
    process.exitCode = 1;
  } finally {
    await tools.prisma.$disconnect();
  }
}
