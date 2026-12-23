/**
 * The browser never calls the API directly: `/api/<resource>` is answered by a
 * route handler of this application. A client written without its route only
 * ever gets a 404, which no unit test of the client can see.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const webDir = process.cwd();

const VERBS: Record<string, string> = {
  apiGet: 'GET',
  apiBlob: 'GET',
  apiPost: 'POST',
  apiPostPublic: 'POST',
  apiUpload: 'POST',
  apiPatch: 'PATCH',
  apiPut: 'PUT',
  apiDelete: 'DELETE',
};

function sourceFiles(dir: string): string[] {
  return readdirSync(join(webDir, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return path === 'app/api' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const sources = ['app', 'components', 'lib'].flatMap(sourceFiles).map((path) => ({
  path,
  code: readFileSync(join(webDir, path), 'utf8'),
}));

/** The route file that answers a path such as `homework` or `public/demo-request`. */
function routeOf(path: string): string | undefined {
  const segments = path.split('/');
  const catchAlls = segments.map((_, i) => [
    ...segments.slice(0, segments.length - i),
    '[[...action]]',
  ]);
  return [segments, ...catchAlls]
    .map((folders) => join(webDir, 'app', 'api', ...folders, 'route.ts'))
    .find((file) => existsSync(file));
}

/** Resources called with each verb by a module of `lib/api`, e.g. `homework` → `PUT`. */
function callsOf(code: string): { resource: string; verb: string }[] {
  const bases = Object.fromEntries(
    [...code.matchAll(/const (\w+) = '\/api\/([\w-]+)[^']*'/g)].map((m) => [m[1], m[2]]),
  );
  const target = String.raw`\(\s*(?:\x60\$\{(\w+)\}|(\w+)\b|['\x60]\/api\/([\w-]+))`;
  const helper = new RegExp(`(${Object.keys(VERBS).join('|')})(?:<[^(]*>)?${target}`, 'g');
  const generic = new RegExp(`apiFetch(?:<[^(]*>)?${target}[^;]*?method: '(\\w+)'`, 'g');

  const found = [
    ...[...code.matchAll(helper)].map((m) => ({
      verb: VERBS[m[1]!]!,
      resource: m[4] ?? bases[m[2] ?? m[3]!],
    })),
    ...[...code.matchAll(generic)].map((m) => ({
      verb: m[4]!,
      resource: m[3] ?? bases[m[1] ?? m[2]!],
    })),
  ];
  return found.filter((call): call is { resource: string; verb: string } => !!call.resource);
}

describe('proxy routes behind the web clients', () => {
  const paths = new Set(
    sources.flatMap(({ code }) =>
      [...code.matchAll(/['"`]\/api\/([\w-]+(?:\/[\w-]+)*)/g)].map((match) => match[1]!),
    ),
  );
  const calls = new Set(
    sources
      .filter(({ path }) => path.startsWith('lib/api/'))
      .flatMap(({ code }) => callsOf(code))
      .map(({ resource, verb }) => `${verb} ${resource}`),
  );

  it('finds what the clients call', () => {
    expect(paths.size).toBeGreaterThan(50);
    expect(calls.size).toBeGreaterThan(100);
    expect(calls).toContain('PUT homework');
  });

  it('exist for every path', () => {
    expect([...paths].filter((path) => !routeOf(path))).toEqual([]);
  });

  it('accept every verb', () => {
    const refused = [...calls].filter((call) => {
      const [verb, resource] = call.split(' ') as [string, string];
      const route = routeOf(resource);
      return !route || !readFileSync(route, 'utf8').includes(`export async function ${verb}(`);
    });

    expect(refused).toEqual([]);
  });
});
