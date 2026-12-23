// Assertions on the rendered Compose configuration (see compose.sh).
import { readFileSync } from 'node:fs';

const LOOPBACK = '127.0.0.1';
const ALWAYS_ON_SERVICES = ['postgres', 'api', 'web'];
const ALL_SERVICES = [...ALWAYS_ON_SERVICES, 'tools'];
const REPLACED_SERVICES = ['api', 'web'];
// While a container is replaced, Caddy makes visitors wait for 30 seconds, then
// shows them an error (deploy/caddy/klasso.caddy).
const MAX_STOP_SECONDS = 5;
const MAX_SECONDS_BETWEEN_START_CHECKS = 2;

const config = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const failures = [];
let checks = 0;

function check(description, condition) {
  checks += 1;
  if (!condition) failures.push(description);
}

for (const name of ALL_SERVICES) {
  check(`service "${name}" is defined`, Boolean(config.services?.[name]));
}

for (const [name, service] of Object.entries(config.services ?? {})) {
  for (const port of service.ports ?? []) {
    check(
      `${name}: port ${port.published} is published on loopback only`,
      port.host_ip === LOOPBACK,
    );
  }
  for (const volume of service.volumes ?? []) {
    if (volume.type !== 'bind') continue;
    // The rendered form omits `create_host_path` when it is false, and the
    // short volume syntax renders it as true: "not true" is the safe state.
    check(
      `${name}: bind mount ${volume.target} never creates its host path`,
      volume.bind?.create_host_path !== true,
    );
  }
  check(`${name}: has a memory limit`, Number(service.mem_limit) > 0);
}

for (const [name, service] of Object.entries(config.services ?? {})) {
  // Unlimited logs once filled the disk of a server shared with other projects.
  const { driver, options } = service.logging ?? {};
  check(
    `${name}: container logs are capped`,
    driver === 'json-file' && Boolean(options?.['max-size']) && Number(options?.['max-file']) > 0,
  );
}

for (const name of ALWAYS_ON_SERVICES) {
  const service = config.services[name];
  check(`${name}: restarts unless stopped`, service?.restart === 'unless-stopped');
  check(`${name}: has a healthcheck`, Boolean(service?.healthcheck?.test));
  check(`${name}: gets time to finish what it is doing`, Boolean(service?.stop_grace_period));
}

/** Seconds of a duration as Compose prints it: 5s, 1m0s. */
function secondsOf(duration) {
  const [, minutes = 0, seconds = 0] = /^(?:(\d+)m)?(?:(\d+)s)?$/.exec(duration ?? '') ?? [];
  return Number(minutes) * 60 + Number(seconds);
}

for (const name of REPLACED_SERVICES) {
  const service = config.services[name];
  // Both wait for every open connection, even one that never carried a request,
  // and Caddy leaves some of those: the whole period is often spent.
  check(
    `${name}: is stopped within ${MAX_STOP_SECONDS} seconds`,
    secondsOf(service?.stop_grace_period) <= MAX_STOP_SECONDS,
  );
  // Nothing that depends on it starts before the first successful check.
  const startInterval = secondsOf(service?.healthcheck?.start_interval);
  check(
    `${name}: is seen as ready as soon as it is`,
    startInterval > 0 && startInterval <= MAX_SECONDS_BETWEEN_START_CHECKS,
  );
}

const { postgres, api, web, tools } = config.services;

check('postgres: publishes no port', (postgres.ports ?? []).length === 0);
check(
  'postgres: runs a pinned minor version of PostgreSQL 17, so no deployment upgrades it',
  /^postgres:17\.\d+-alpine$/.test(postgres.image),
);
check(
  'postgres: data directory is a bind mount',
  (postgres.volumes ?? []).some(
    (volume) => volume.type === 'bind' && volume.target === '/var/lib/postgresql/data',
  ),
);

check(
  'api: waits for a healthy postgres',
  api.depends_on?.postgres?.condition === 'service_healthy',
);
// The deployment migrates the database before replacing anything. An API that
// also migrated at boot could never be rolled back after a failed migration.
check(
  'api: starts the server directly, without migrating the database',
  JSON.stringify(api.command) === JSON.stringify(['node', 'dist/main']),
);
for (const [name, service] of [
  ['api', api],
  ['web', web],
]) {
  // Node ignores SIGTERM when it is process 1: without an init, every
  // replacement waits for the grace period and cuts the running requests.
  check(`${name}: receives stop signals through an init process`, service.init === true);
}
check(
  'web: is replaced only once the api answers',
  web.depends_on?.api?.condition === 'service_healthy',
);
check(
  'api: labels its error reports with the environment and the release',
  api.environment?.SENTRY_ENVIRONMENT === 'preprod' && api.environment?.KLASSO_RELEASE === 'test',
);
check('api: publishes host port 4200', api.ports?.[0]?.published === '4200');
check('web: publishes host port 3400', web.ports?.[0]?.published === '3400');
check(
  'web: reaches the api over the internal network, not back through the public proxy',
  web.environment?.API_INTERNAL_URL === 'http://api:4000',
);
check(
  'api: reaches the database through the internal service name',
  String(api.environment?.DATABASE_URL).includes('@postgres:5432/'),
);

check('tools: is only started on demand', (tools.profiles ?? []).includes('tools'));
check('tools: publishes no port', (tools.ports ?? []).length === 0);
check(
  'tools: waits for a healthy postgres',
  tools.depends_on?.postgres?.condition === 'service_healthy',
);

if (failures.length > 0) {
  for (const failure of failures) console.error(`  FAIL ${failure}`);
  console.error(`\n${checks - failures.length} passed, ${failures.length} failed`);
  process.exit(1);
}
console.log(`${checks} passed, 0 failed`);
