import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import { Prisma, PrismaClient } from '@prisma/client';
import type { GlobalSetupContext } from 'vitest/node';

/** Where one is while making or dropping the others: nobody may be connected to them. */
const MAINTENANCE = 'postgres';

const OF_A_WORKER = /_worker_\d+$/;

/** What Prisma says when no server answers. */
const UNREACHABLE = 'P1001';

/** The address of the shell, or else the one that the API would read in its own file. */
export function givenAddress(
  shell: Record<string, string | undefined>,
  file = '.env',
): string | undefined {
  if (shell.DATABASE_URL) return shell.DATABASE_URL;
  return existsSync(file) ? parseEnv(readFileSync(file, 'utf8')).DATABASE_URL : undefined;
}

const nameIn = (address: string): string => decodeURIComponent(new URL(address).pathname.slice(1));

/** The same server, with the same parameters. */
function onDatabase(address: string, name: string): string {
  const url = new URL(address);
  url.pathname = `/${encodeURIComponent(name)}`;
  return url.href;
}

/** The address of the copy that one worker of Vitest has for itself. */
export function databaseOf(address: string, worker: number): string {
  return onDatabase(address, `${nameIn(address).replace(OF_A_WORKER, '')}_worker_${worker}`);
}

async function answers(server: PrismaClient): Promise<boolean> {
  try {
    await server.$connect();
    return true;
  } catch (error) {
    const isInitialization = error instanceof Prisma.PrismaClientInitializationError;
    if (isInitialization && error.errorCode === UNREACHABLE) return false;
    throw error;
  }
}

/**
 * Several files run at the same time, and what one deletes another may be reading: each worker has
 * its own copy of the test database, made when the tests start and dropped when they end. The one
 * they are made from is never written to.
 *
 * Without an address, or a server that answers, only the tests that need no database can pass.
 */
export default async function copyDatabase({ config }: GlobalSetupContext) {
  const address = givenAddress(process.env);
  if (!address) return undefined;

  // The workers receive the environment of this process.
  process.env.DATABASE_URL = address;

  const workers = Array.from({ length: config.maxWorkers }, (_, index) => index + 1);
  const copies = workers.map((worker) => nameIn(databaseOf(address, worker)));
  const server = new PrismaClient({ datasourceUrl: onDatabase(address, MAINTENANCE) });
  if (!(await answers(server))) return undefined;

  const dropCopies = async () => {
    for (const copy of copies) {
      await server.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${copy}" WITH (FORCE)`);
    }
  };

  // A run that was interrupted left its own.
  await dropCopies();
  for (const copy of copies) {
    await server.$executeRawUnsafe(`CREATE DATABASE "${copy}" TEMPLATE "${nameIn(address)}"`);
  }
  return async () => {
    await dropCopies();
    await server.$disconnect();
  };
}
