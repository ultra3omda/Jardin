import { describe, expect, it } from 'vitest';

import { clientSources } from './__tests__/client-sources';

/**
 * Files that own a `fetch`: the client door, the server door, a cached public
 * read, and the form of the public site, whose pages must not load the
 * back-office's helpers.
 */
const DOORS = new Set([
  'lib/api/http.ts',
  'lib/api/upstream.ts',
  'lib/tenant/brand.ts',
  'components/landing/send-demo-request.ts',
]);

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
]);

/** The files, but those of a list, whose code matches. */
function filesWith(pattern: RegExp, except: Set<string>): string[] {
  return clientSources
    .filter(({ path, code }) => !except.has(path) && pattern.test(code))
    .map(({ path }) => path);
}

describe('requests of the web client', () => {
  it('finds the source files', () => {
    expect(clientSources.length).toBeGreaterThan(200);
  });

  it('all go through lib/api/http.ts', () => {
    const directCall = /(?<![A-Za-z.])fetch\s*\(|(?:globalThis|window)\.fetch/;

    expect(filesWith(directCall, new Set([...DOORS, ...NOT_MOVED_YET]))).toEqual([]);
  });

  it('reject with one single error class', () => {
    expect(filesWith(/class \w*ApiError\b/, new Set(['lib/api/api-error.ts']))).toEqual([]);
  });
});
