import { readFileSync, readdirSync } from 'node:fs';

function filesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return path === 'app/api' ? [] : filesIn(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** The code of the web client, for the tests that check a rule on all of it. */
export const clientSources = ['app', 'components', 'lib']
  .flatMap(filesIn)
  .map((path) => ({ path, code: readFileSync(path, 'utf8') }));
