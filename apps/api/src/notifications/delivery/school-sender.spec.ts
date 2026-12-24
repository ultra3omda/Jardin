import { describe, expect, it } from 'vitest';

import { schoolSender } from './school-sender';

describe('the sender of a mail', () => {
  it.each(['Klasso <noreply@klasso.test>', 'noreply@klasso.test', '<noreply@klasso.test>'])(
    'carries the name of the school, on the address of Klasso (%s)',
    (from) => {
      expect(schoolSender('École Les Jasmins', from)).toBe(
        'École Les Jasmins <noreply@klasso.test>',
      );
    },
  );

  it('keeps a name written in Arabic', () => {
    expect(schoolSender('مدرسة الياسمين', 'noreply@klasso.test')).toBe(
      'مدرسة الياسمين <noreply@klasso.test>',
    );
  });

  it('lets no name change the address, nor add a line to the mail', () => {
    expect(
      schoolSender('Les "Petits" <x@evil.test>,\r\nBcc: all@evil.test (Sfax)', 'a@klasso.test'),
    ).toBe('Les Petits x evil.test Bcc all evil.test Sfax <a@klasso.test>');
  });

  it('keeps the usual sender when nothing is left of the name', () => {
    expect(schoolSender(' <> ', 'Klasso <noreply@klasso.test>')).toBe(
      'Klasso <noreply@klasso.test>',
    );
  });
});
