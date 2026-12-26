/**
 * A family written by hand in a component is one the Arabic faces do not reach. Each place that
 * sets one asks `useFace` for it, or is listed here with its reason.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { familiesByHand } from '@/lib/test-utils/families-by-hand';

describe('a family set by hand', () => {
  /** Each place is known, with the reason why the Arabic faces do not reach it. */
  const LEFT_ALONE: Record<string, string> = {
    'packages/ui-mobile/src/components/Fab.tsx › fontFamily: fonts.bodyBold':
      'being rewritten with the icons',
    'apps/mobile/app/(app)/parent/payments.tsx › fontFamily: fonts.bodyBold':
      'invoices and payments wait for their own wave',
    'apps/mobile/components/grades/mark-line.tsx › fontFamily': 'a mark is made of figures only',
  };
  const ROOT = path.join(__dirname, '../../../../..');
  const FOLDERS = [
    'apps/mobile/app',
    'apps/mobile/components',
    'packages/ui-mobile/src/components',
  ];

  const sources = FOLDERS.flatMap((folder) =>
    readdirSync(path.join(ROOT, folder), { recursive: true })
      .map((file) => `${folder}/${String(file).replace(/\\/g, '/')}`)
      .filter((file) => /\.tsx?$/.test(file) && !file.includes('__tests__')),
  );

  it('goes through `useFace`, which knows the Arabic faces, in each place of each file', () => {
    const byHand = sources.flatMap((file) =>
      familiesByHand(readFileSync(path.join(ROOT, file), 'utf8')).map(
        (place) => `${file} › ${place}`,
      ),
    );

    expect(byHand.sort()).toEqual(Object.keys(LEFT_ALONE).sort());
  });

  it.each([
    [
      'a family next to one of `useFace`',
      "const { fontFamily } = useFace('body'); const a = { fontFamily }; const b = { fontFamily: fonts.body };",
      ['fontFamily: fonts.body'],
    ],
    [
      'a family of a role, taken by its name',
      'const { fontFamily } = textVariants.body; const a = { fontFamily };',
      ['fontFamily'],
    ],
    [
      'a role spread in a style',
      "const face = useFace('body'); const a = { ...textVariants.body, ...face };",
      ['textVariants.body'],
    ],
    [
      'a family chosen between two',
      "const face = useFace('body'); const a = { fontFamily: isBold ? fonts.bodyBold : face.fontFamily };",
      ['fontFamily: isBold ? fonts.bodyBold : face.fontFamily'],
    ],
    [
      'the same name in another component',
      "function A() { const { fontFamily } = useFace('body'); return { fontFamily }; } function B() { return { fontFamily }; }",
      ['fontFamily'],
    ],
    [
      'a role given as a style',
      'const a = <Text style={[textVariants.body, style]} />;',
      ['textVariants.body'],
    ],
  ])('is seen: %s', (_what, source, places) => {
    expect(familiesByHand(source)).toEqual(places);
  });

  it.each([
    [
      'taken from the face by its name',
      "const { fontFamily, fontSize } = useFace('body'); const a = { fontFamily, fontSize };",
    ],
    [
      'read in the face',
      "const face = faceFor('body', true, text); const a = { fontFamily: face.fontFamily };",
    ],
    [
      'of an outer function',
      "function A() { const { fontFamily } = useFace('body'); return () => { return { fontFamily }; }; }",
    ],
    [
      'not taken from a role',
      'const { lineHeight } = textVariants.body; const a = { lineHeight };',
    ],
    ['the size of a role', 'const a = { fontSize: textVariants.body.fontSize };'],
  ])('is not one when it is %s', (_what, source) => {
    expect(familiesByHand(source)).toEqual([]);
  });
});
