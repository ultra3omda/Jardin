/* eslint-disable no-console */
/**
 * Fills a database, or puts it right again: the offers of Klasso, its super-admin and
 * both demo schools as they should be today. Running it twice changes nothing, and
 * whatever visitors did to the demo schools is gone.
 *
 * The content of the demo schools is in `prisma/demo`. The output can go to a public
 * log: it holds no password.
 *
 *   SEED_NOW=2026-09-01     to see the demo schools on another day
 *   DEMO_PASSWORD=…         to sign in to a demo account with its address
 *   SEED_DEMO_CONTENT=true  prospects and a contract for the sales pages, never in production
 */
import { createId } from '@paralleldrive/cuid2';
import { Locale, PrismaClient, type UserRole } from '@prisma/client';

import { ensurePlatformSuperAdmin } from '../src/common/seed/platform-super-admin';
import { demoNow } from './demo/demo-clock';
import { demoPasswordHash } from './demo/demo-password';
import { failureOf } from './demo/failure';
import { resetDemoSchools } from './demo/reset-demo-schools';
import { SALES_AGENT, writeSalesContent } from './demo/sales-content';
import { ensureSubscriptionPlans } from './demo/subscription-plans';

const prisma = new PrismaClient();

/** An account of the platform with the password of the demo: never the super-admin. */
async function upsertUser(account: {
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  passwordHash: string;
}): Promise<{ id: string }> {
  const { email } = account;
  const existing = await prisma.user.findFirst({ where: { tenantId: null, email } });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: { ...account, deletedAt: null },
    });
  }
  return prisma.user.create({
    data: { id: createId(), ...account, locale: Locale.fr, emailVerifiedAt: new Date() },
  });
}

async function main(): Promise<void> {
  const now = demoNow();
  await ensureSubscriptionPlans(prisma);
  const superAdmin = await ensurePlatformSuperAdmin(prisma);
  const schools = await resetDemoSchools(prisma, now);

  if (process.env.SEED_DEMO_CONTENT === 'true') {
    const agent = await upsertUser({ ...SALES_AGENT, passwordHash: await demoPasswordHash() });
    await writeSalesContent(prisma, { agentId: agent.id, superAdminId: superAdmin.id }, now);
    console.log('Demandes de démo et contrat inventés : écrits pour les pages commerciales.');
  }

  for (const { slug } of schools) console.log(`École de démonstration remise à neuf : ${slug}`);
  console.log('Pour les ouvrir : les boutons de démonstration de la page de connexion.');
}

main()
  .catch((error: unknown) => {
    const isPublicLog = process.env.NODE_ENV === 'production';
    console.error('Échec :', isPublicLog ? failureOf(error) : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
