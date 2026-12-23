// Assertions on the rendered Compose configuration (see compose.sh).
import { readFileSync } from 'node:fs';

const LOOPBACK = '127.0.0.1';
const ALWAYS_ON_SERVICES = ['postgres', 'api', 'web'];
const ALL_SERVICES = [...ALWAYS_ON_SERVICES, 'tools'];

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

for (const name of ALWAYS_ON_SERVICES) {
  check(`${name}: restarts unless stopped`, config.services[name]?.restart === 'unless-stopped');
}

const { postgres, api, web, tools } = config.services;

check('postgres: publishes no port', (postgres.ports ?? []).length === 0);
check('postgres: runs PostgreSQL 17', /^postgres:17(\.|-|$)/.test(postgres.image));
check('postgres: has a healthcheck', Boolean(postgres.healthcheck?.test));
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
