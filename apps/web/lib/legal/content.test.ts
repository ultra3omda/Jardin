import { describe, expect, it } from 'vitest';

import { LEGAL_DOCS } from './content';

const texts = Object.values(LEGAL_DOCS).flatMap((doc) =>
  [doc.title, ...doc.intro, ...doc.sections.flatMap(({ heading, body }) => [heading, ...body])].map(
    (text) => `${doc.slug}: ${text}`,
  ),
);

describe('legal pages', () => {
  it('show no blank left for somebody to fill in', () => {
    expect(texts.filter((text) => /COMPLÉTER|undefined|\[|\]/.test(text))).toEqual([]);
  });

  it('name the companies that really hold or carry the data', () => {
    const all = texts.join('\n');
    for (const company of ['OVHcloud', 'Cloudflare', 'Resend', 'ClicToPay', 'Expo', 'Sentry']) {
      expect(all).toContain(company);
    }
    expect(all).not.toMatch(/Vercel|Railway|Neon/);
  });

  it('do not promise a trial, which does not exist', () => {
    expect(texts.filter((text) => /\bessai\b/i.test(text))).toEqual([]);
  });
});
