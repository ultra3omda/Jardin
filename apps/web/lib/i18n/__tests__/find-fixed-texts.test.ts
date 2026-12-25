/** What the guard of the texts takes for a text that somebody reads, and what it leaves alone. */
import { describe, expect, it } from 'vitest';

import { fixedTextsOf } from '../../../../../tools/i18n/fixed-texts';

const textsOf = (source: string) => fixedTextsOf('page.tsx', source).map(({ text }) => text);

describe('What is written in the code', () => {
  it.each([
    ['a sentence', 'const page = <p>Aucun élève</p>;', 'Aucun élève'],
    ['a single word', 'const page = <th>Nom</th>;', 'Nom'],
    ['what is read aloud', 'const page = <nav aria-label="Menu" />;', 'Menu'],
    ['one of two choices', "const page = <b title={isNew ? 'Nouveau' : ''} />;", 'Nouveau'],
    ['the name of a choice', "const choices = [{ value: 'A', label: 'Lundi' }];", 'Lundi'],
    ['a piece of a sentence', 'const title = `Bulletin de ${name}`;', 'Bulletin de'],
    ['the value given to a text', "const title = t('delete', { name: 'Le cours' });", 'Le cours'],
  ])('is found when it is shown: %s', (_, source, text) => {
    expect(textsOf(source)).toEqual([text]);
  });

  it.each([
    ['a key that is pressed', "if (event.key === 'Enter') send();"],
    ['the keys of a shortcut', "const page = <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>;"],
    ['a role in an attribute', "const page = <None hint={role !== 'PARENT' ? 'staff' : 'you'} />;"],
    ['a case', "switch (event.key) { case 'Escape': close(); }"],
    ['the key of a text put together', 'const title = t(`${action}Done`);'],
    ['the key of a rich text', 'const title = t.rich(`${action}Text`, values);'],
    ['the name of a component in the tools', "Button.displayName = 'Button';"],
    ['the name of the product', "const title = `${t('title')} — Klasso`;"],
    ['a word of the protocol', "cookie.push('Secure');"],
    ['a font', `const style = { fontFamily: "'Public Sans', sans-serif" };`],
    ['an error for a developer', "throw new Error('Pas de session ouverte');"],
  ])('is left alone when nobody reads it: %s', (_, source) => {
    expect(textsOf(source)).toEqual([]);
  });
});
