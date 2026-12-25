import { expect, it } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

const FORM_TAG = /<form\b(?:=>|[^>])*>/g;
/** Pages that are in French only, for now; and the public page, whose schema has its own texts. */
const SAYS_IT_ITSELF = /^components\/(hr|crud)\/|^components\/landing\/demo-form\.tsx$/;

// Said by the browser, what is wrong would be in the language of the browser, not of the page.
it('a form that checks what was typed keeps the browser from answering first', () => {
  const answeredByTheBrowser = clientSources.flatMap(({ path, code }) =>
    [...code.matchAll(FORM_TAG)]
      .filter(([tag]) => tag.includes('.handleSubmit(') && !tag.includes('noValidate'))
      .map(() => path),
  );

  expect(answeredByTheBrowser).toEqual([]);
});

// Left to itself, zod says what is wrong in English.
it('a form that checks what was typed says what is wrong in the language of the page', () => {
  const byItself = clientSources
    .filter(({ code }) => code.includes('zodResolver('))
    .map(({ path }) => path)
    .filter((path) => path !== 'lib/validation/use-schema-resolver.ts');

  expect(byItself.filter((path) => !SAYS_IT_ITSELF.test(path))).toEqual([]);
});

// Theirs read « 10,5 » as nothing, or lose the comma.
it('an amount is never typed in a field for numbers of the browser', () => {
  const money = /\/(billing|caisse|depenses|fournisseurs|frais|payments)\//;
  const ofTheBrowser = clientSources
    .filter(({ path, code }) => money.test(path) && /type="number"/.test(code))
    .map(({ path }) => path);

  expect(ofTheBrowser).toEqual([]);
});
