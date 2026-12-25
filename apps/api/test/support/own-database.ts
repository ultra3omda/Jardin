import { databaseOf } from './databases';

const { DATABASE_URL: address, VITEST_POOL_ID: worker } = process.env;

// Before each file of tests: everything it starts reads the address from here.
if (address) process.env.DATABASE_URL = databaseOf(address, Number(worker));
