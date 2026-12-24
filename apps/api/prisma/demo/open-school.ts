/** The two things a demo school never loses: its tenant and the accounts of the demo buttons. */
import { createId } from '@paralleldrive/cuid2';
import { Locale, type Prisma, type UserRole } from '@prisma/client';

import { DEMO_PERSONA_MAP } from '../../src/demo-login/demo-login.constants';
import {
  DEMO_ROLE_MAP,
  DEMO_TENANT_BRANDS,
  DEMO_TENANT_MAP,
  DEMO_USER_NAMES,
  type DemoSchoolSlug,
} from '../../src/demo-login/demo-login.tenants';
import { DEMO_PERSONAS } from '../../src/demo-login/dto/demo-login.dto';
import { DEMO_TIME_ZONE, instantAt, type DemoClock } from './demo-clock';
import { phoneNumber } from './shared/people';

/** Printed on the invoices of the demo. Nobody can be called there, nor written to. */
const CONTACT = {
  address: 'Avenue de la Démonstration, Tunis',
  phone: phoneNumber(0),
  contactEmail: 'contact@ecole.example',
  taxId: null,
};

interface Persona {
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

export const personasOf = (slug: DemoSchoolSlug): Persona[] =>
  DEMO_PERSONAS.filter((persona) => DEMO_PERSONA_MAP[persona].tenantSlug === slug).map(
    (persona) => {
      const { email } = DEMO_PERSONA_MAP[persona];
      return { email, role: DEMO_ROLE_MAP[persona], ...DEMO_USER_NAMES[email] };
    },
  );

/**
 * Opens the tenant again under its own name. The row stays locked until the end of
 * the transaction: two resets at the same time wait for each other.
 */
export async function openTenant(
  tx: Prisma.TransactionClient,
  slug: DemoSchoolSlug,
  now: Date,
): Promise<{ id: string; slug: DemoSchoolSlug; name: string }> {
  const { name, type } = DEMO_TENANT_MAP[slug];
  const facts = {
    name,
    type,
    locale: Locale.fr,
    timezone: DEMO_TIME_ZONE,
    brand: DEMO_TENANT_BRANDS[slug] as Prisma.InputJsonValue,
    ...CONTACT,
    status: 'ACTIVE',
    onboardingCompletedAt: now,
    deletedAt: null,
  } as const;
  const { id } = await tx.tenant.upsert({
    where: { slug },
    update: facts,
    create: { id: createId(), slug, ...facts },
    select: { id: true },
  });
  return { id, slug, name };
}

/** The accounts of the demo buttons that are already there, by address. */
export async function knownPersonas(
  tx: Prisma.TransactionClient,
  { id: tenantId, slug }: { id: string; slug: DemoSchoolSlug },
): Promise<Map<string, string>> {
  const accounts = await tx.user.findMany({
    where: { tenantId, email: { in: personasOf(slug).map(({ email }) => email) } },
    select: { id: true, email: true },
  });
  return new Map(accounts.map(({ id, email }) => [email, id]));
}

/** Gives each of them its name, its role and its settings back, under the same id. */
export async function restorePersonas(
  tx: Prisma.TransactionClient,
  { id: tenantId, slug }: { id: string; slug: DemoSchoolSlug },
  { clock, passwordHash }: { clock: DemoClock; passwordHash: string },
  idOf: (email: string) => string,
): Promise<void> {
  const openedAt = instantAt(clock.terms[0].startDate, '08:00');
  for (const [i, { email, ...who }] of personasOf(slug).entries()) {
    const facts = {
      ...who,
      email,
      passwordHash,
      phone: phoneNumber(i + 1),
      locale: Locale.fr,
      externalRef: null,
      emailVerifiedAt: openedAt,
      passwordChangedAt: null,
      expoPushToken: null,
      pushEnabled: true,
      emailNotificationsEnabled: true,
      deletedAt: null,
    };
    const id = idOf(email);
    await tx.user.upsert({
      where: { id },
      update: facts,
      create: { id, tenantId, createdAt: openedAt, ...facts },
    });
  }
}
