import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/** Files that own a `fetch`: the client door, the server door, and a cached public read. */
const DOORS = new Set(['lib/api/http.ts', 'lib/api/upstream.ts', 'lib/tenant/brand.ts']);

/**
 * Screens written before `lib/api/http.ts` was the only door. They lose the
 * session after fifteen minutes and read errors their own way: take a file off
 * this list when it is moved to the helpers, never add one.
 */
const NOT_MOVED_YET = new Set([
  'app/[locale]/(app)/absences/page.tsx',
  'app/[locale]/(app)/announcements/page.tsx',
  'app/[locale]/(app)/bulletins/page.tsx',
  'app/[locale]/(app)/children/[id]/child-detail.tsx',
  'app/[locale]/(app)/classes/[id]/class-detail.tsx',
  'app/[locale]/(app)/classes/[id]/grades/grades-client.tsx',
  'app/[locale]/(app)/commercial/new/create-organization-form.tsx',
  'app/[locale]/(app)/evaluations/page.tsx',
  'app/[locale]/(app)/notes/page.tsx',
  'app/[locale]/(app)/notifications/notifications-client.tsx',
  'app/[locale]/(app)/observations/create-observation-modal.tsx',
  'app/[locale]/(app)/payments/[id]/page.tsx',
  'app/[locale]/(app)/payments/page.tsx',
  'app/[locale]/(app)/schedule/page.tsx',
  'app/[locale]/(app)/settings/branding/logo-uploader.tsx',
  'app/[locale]/(app)/settings/establishment/page.tsx',
  'app/[locale]/(app)/settings/grade-periods/page.tsx',
  'app/[locale]/(app)/settings/subjects/page.tsx',
  'app/[locale]/(app)/students/[id]/bulletin/bulletin-client.tsx',
  'app/[locale]/(app)/students/components/photo-upload.tsx',
  'app/[locale]/onboarding/onboarding-wizard.tsx',
  'components/app-shell/notification-bell.tsx',
  'components/landing/demo-form.tsx',
]);

const webDir = process.cwd();

function sourceFiles(dir: string): string[] {
  return readdirSync(join(webDir, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return path === 'app/api' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const files = ['app', 'components', 'lib'].flatMap(sourceFiles);

describe('requests of the web client', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(200);
    expect(files.map((path) => relative(webDir, join(webDir, path)))).not.toContain('');
  });

  it('all go through lib/api/http.ts', () => {
    const offenders = files.filter(
      (path) =>
        !DOORS.has(path) &&
        !NOT_MOVED_YET.has(path) &&
        /(?<![A-Za-z.])fetch\s*\(|(?:globalThis|window)\.fetch/.test(
          readFileSync(join(webDir, path), 'utf8'),
        ),
    );

    expect(offenders).toEqual([]);
  });

  it('reject with one single error class', () => {
    const offenders = files.filter(
      (path) =>
        path !== 'lib/api/api-error.ts' &&
        /class \w*ApiError\b/.test(readFileSync(join(webDir, path), 'utf8')),
    );

    expect(offenders).toEqual([]);
  });
});
