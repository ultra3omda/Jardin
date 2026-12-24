import { expect, it } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

const FORM_TAG = /<form\b(?:=>|[^>])*>/g;

// Said by the browser, what is wrong would be in the language of the browser, not of the page.
it('a form that checks what was typed keeps the browser from answering first', () => {
  const answeredByTheBrowser = clientSources.flatMap(({ path, code }) =>
    [...code.matchAll(FORM_TAG)]
      .filter(([tag]) => tag.includes('.handleSubmit(') && !tag.includes('noValidate'))
      .map(() => path),
  );

  expect(answeredByTheBrowser).toEqual([]);
});
