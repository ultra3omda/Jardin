import { describe, expect, it } from 'vitest';

import { inKlasso, listed, paid, planOf, written } from '../../../test/support/educakids-plan';
import type { ImportPlan } from './plan';
import type { KnownPayment } from './school-snapshot';

const aboutPayments = ({ remarks }: ImportPlan) =>
  remarks
    .filter(({ code }) => code.endsWith('-payments'))
    .map(({ code, item }) => `${code} ${item}`);

describe('buildPlan, for a payment Klasso already has', () => {
  it('leaves it to the child who left when a namesake comes in their group', () => {
    const cash = [paid('Adam Doublefam')];
    const pupils = [inKlasso('201', { hasLeft: true })];
    const payments = written(planOf({ cash }, { pupils }));

    const again = planOf({ pupils: [listed('240', 'Doublefam Adam')], cash }, { pupils, payments });

    expect(payments).toMatchObject([{ pupilId: '201' }]);
    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('still tells two namesakes apart once both have changed group', () => {
    const cash = [paid('Adam Doublefam'), paid('Adam Doublefam', 'Jardin 4 ans')];
    const pupils = [inKlasso('201'), inKlasso('202')];
    const before = [
      listed('201', 'Doublefam Adam'),
      listed('202', 'Doublefam Adam', 'Jardin 4 ans: Les Essais'),
    ];
    const payments = written(planOf({ pupils: before, cash }, { pupils }));

    const after = [
      listed('201', 'Doublefam Adam', 'Jardin 4 ans: Les Moyens'),
      listed('202', 'Doublefam Adam', 'Jardin 5 ans: Les Grands'),
    ];
    const again = planOf({ pupils: after, cash }, { pupils, payments });

    expect(payments.map(({ pupilId }) => pupilId)).toEqual(['201', '202']);
    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('gives each of two namesakes their own when they paid the same thing the same day', () => {
    const pupils = [inKlasso('201'), inKlasso('202')];
    const rows = [
      listed('201', 'Doublefam Adam'),
      listed('202', 'Doublefam Adam', 'Jardin 4 ans: Les Essais'),
    ];
    const first = [paid('Adam Doublefam')];
    const payments = written(planOf({ pupils: rows, cash: first }, { pupils }));

    // The newest payment comes first, as in EducaKids.
    const cash = [paid('Adam Doublefam', 'Jardin 4 ans'), ...first];
    const again = planOf({ pupils: rows, cash }, { pupils, payments });

    expect(payments.map(({ pupilId }) => pupilId)).toEqual(['201']);
    expect(again.payments.create.map(({ pupilId }) => pupilId)).toEqual(['202']);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('recognises it, and says so, once the school has corrected the name of a child who left', () => {
    const cash = [paid('Adam Doublefam')];
    const payments = written(planOf({ cash }, { pupils: [inKlasso('201')] }));

    const pupils = [inKlasso('201', { firstName: 'Adem', hasLeft: true })];
    const again = planOf({ cash }, { pupils, payments });

    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual(['other-name-payments élève#201']);
  });

  it('does not give it to the line of another child of the family, whatever comes first', () => {
    const sami = { firstName: 'Sami' };
    const payments = written(
      planOf({ cash: [paid('Sami Doublefam')] }, { pupils: [inKlasso('201', sami)] }),
    );

    // Two of them now, and none in the group of the payment.
    const pupils = [inKlasso('201', sami), inKlasso('202', sami)];
    const again = planOf(
      { cash: [paid('Adam Doublefam'), paid('Sami Doublefam')] },
      { pupils, payments },
    );

    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([
      'unmatched-payments cash#2 150.000 TND (aucun élève de ce nom)',
    ]);
  });

  it('does not take a name that two children have for a misspelt one', () => {
    const lina = inKlasso('203', { firstName: 'Lina' });
    const payments = written(planOf({ cash: [paid('Lina Doublefam')] }, { pupils: [lina] }));

    const pupils = [inKlasso('201'), inKlasso('202'), lina];
    const again = planOf({ cash: [paid('Adam Doublefam')] }, { pupils, payments });

    expect(aboutPayments(again)).toEqual([
      'unmatched-payments cash#2 150.000 TND (élève#201 ou élève#202)',
      expect.stringMatching(/^vanished-payments facture id-1 150\.000 TND$/),
    ]);
  });

  it('gives it to the right child once the school has cancelled it for their namesake', () => {
    const cash = [paid('Adam Doublefam')];
    const pupils = [inKlasso('201', { hasLeft: true })];
    const payments = written(planOf({ cash }, { pupils })).map(
      (payment): KnownPayment => ({ ...payment, status: 'CANCELLED' }),
    );

    const again = planOf({ pupils: [listed('240', 'Doublefam Adam')], cash }, { pupils, payments });

    expect(again.payments.create).toMatchObject([{ pupilId: again.pupils.create[0]?.id }]);
  });

  it('counts it for one line only', () => {
    const pupils = [inKlasso('201', { firstName: 'Adem' })];
    const payments = written(planOf({ cash: [paid('Adem Doublefam')] }, { pupils }));

    const again = planOf(
      { cash: [paid('Adem Doublefam'), paid('Adam Doublefam')] },
      { pupils, payments },
    );

    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([
      'unmatched-payments cash#3 150.000 TND (aucun élève de ce nom)',
    ]);
  });

  it('leaves to the school a payment that EducaKids has moved to a brother or a sister', () => {
    const pupils = [inKlasso('201')];
    const payments = written(planOf({ cash: [paid('Adam Doublefam')] }, { pupils }));

    const again = planOf({ cash: [paid('Lina Doublefam')] }, { pupils, payments });

    expect(aboutPayments(again)).toEqual([
      'unmatched-payments cash#2 150.000 TND (aucun élève de ce nom)',
      expect.stringMatching(/^vanished-payments facture id-1 150\.000 TND$/),
    ]);
  });

  it('does not take for it the payment of a child with another name', () => {
    const pupils = [inKlasso('201', { lastName: 'Ben Doublefam' })];
    const payments = written(planOf({ cash: [paid('Adam Ben Doublefam')] }, { pupils }));

    const again = planOf({ cash: [paid('Lina Ben Autrefam')] }, { pupils, payments });

    expect(aboutPayments(again)).toEqual([
      'unmatched-payments cash#2 150.000 TND (aucun élève de ce nom)',
      expect.stringMatching(/^vanished-payments facture id-1 150\.000 TND$/),
    ]);
  });
});

describe('buildPlan, for a file the school opened by hand then closed', () => {
  const closed = inKlasso('by-hand', { ekId: null, hasLeft: true });

  it('gives it the payments of a name that nobody else has', () => {
    const { payments } = planOf({ cash: [paid('Adam Doublefam')] }, { pupils: [closed] });

    expect(payments.create).toMatchObject([{ pupilId: 'by-hand' }]);
  });

  it('leaves it the payments it already has', () => {
    const cash = [paid('Adam Doublefam')];
    const payments = written(planOf({ cash }, { pupils: [closed] }));

    const pupils = [listed('240', 'Doublefam Adam')];
    const again = planOf({ pupils, cash }, { pupils: [closed], payments });

    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('leaves it out when EducaKids has a pupil of this name: it was a double', () => {
    const pupils = [listed('201', 'Doublefam Adam', 'Jardin 4 ans: Les Moyens')];
    const again = planOf({ pupils, cash: [paid('Adam Doublefam')] }, { pupils: [closed] });

    expect(again.payments.create).toMatchObject([{ pupilId: again.pupils.create[0]?.id }]);
    expect(aboutPayments(again)).toEqual(['other-class-payments cash#2 150.000 TND']);
  });
});
