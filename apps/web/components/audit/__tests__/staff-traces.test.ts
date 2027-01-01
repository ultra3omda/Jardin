import { renderHook } from '@testing-library/react';
import { createElement, Fragment } from 'react';
import { describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { inLocale } from '@/lib/test-utils/in-locale';

import { actionGroups, actionName } from '../action-names';
import { describeTrace, type Trace, type Words } from '../describe-trace';
import { useWords } from '../use-words';

const EMPLOYEE = 'a'.repeat(24);
const MATHS = 'b'.repeat(24);
const UNNAMED = 'c'.repeat(24);

const NAMES = { [EMPLOYEE]: 'Olfa Ben Ali', [MATHS]: 'Mathématiques' };

/** The words of a director who reads this language. */
const forDirector = (locale: Locale): Words => ({
  ...renderHook(() => useWords(), {
    wrapper: ({ children }) => inLocale(createElement(Fragment, null, children), locale),
  }).result.current,
  names: NAMES,
});

const PAY = {
  baseSalary: '1450.75',
  grossSalary: '1570.875',
  totalDeductions: '200',
  netSalary: '1370.875',
  currency: 'TND',
};
const BONUS = { label: 'Prime de rentrée', kind: 'EARNING', amount: '120.125' };
const ADVANCE = { label: 'Avance', kind: 'DEDUCTION', amount: '200' };
const LINE_ADDED = {
  employeeId: EMPLOYEE,
  period: '2026-11',
  component: BONUS,
  netBefore: '1450.75',
  netAfter: '1570.875',
};

/** What the page writes: the details, then what changed. The thin spaces of the amounts are made plain. */
function read(details: Trace['details'], locale: Locale = 'fr'): string[] {
  const { lines, changes } = describeTrace({ details, listLengths: {} }, forDirector(locale));
  return [
    ...lines.map(({ label, texts }) => `${label} : ${texts.join(' | ')}`),
    ...changes.map(({ label, before, after, isKept }) =>
      isKept ? `${label} : ${before} → ${after}` : `${label} : contenu non conservé`,
    ),
  ].map((line) => line.replace(/\s/g, ' '));
}

describe('What the journal says of the staff file', () => {
  it('say from which day a salary changed, and what it was', () => {
    expect(
      read({
        employeeId: EMPLOYEE,
        effectiveOn: '2027-01-01',
        fields: ['baseSalary'],
        values: { baseSalary: { from: '1250.5', to: '1300' } },
      }),
    ).toEqual([
      'Employé : Olfa Ben Ali',
      'À compter du : 01/01/2027',
      'Salaire de base : 1 250,500 → 1 300,000',
    ]);
  });

  it('say a rate in percent, as it is typed, and only name what is personal', () => {
    expect(
      read({
        fields: ['workAccidentRate', 'owesTrainingTax', 'rib'],
        values: {
          workAccidentRate: { from: null, to: 55 },
          owesTrainingTax: { from: true, to: false },
        },
      }),
    ).toEqual([
      "Taux d'accident du travail : vide → 0,55 %",
      'Doit la taxe de formation professionnelle (TFP) : Oui → Non',
      'RIB : contenu non conservé',
    ]);
  });

  it('writes the month and the amounts of a cancelled payslip as the payslip did', () => {
    const details = {
      payslipId: UNNAMED,
      employeeId: EMPLOYEE,
      period: '2026-11',
      reason: 'Prime oubliée',
      ...PAY,
      issuedAt: '2026-11-30T09:00:00.000Z',
      components: [BONUS, ADVANCE],
    };

    expect(read(details)).toEqual([
      'Employé : Olfa Ben Ali',
      'Motif : Prime oubliée',
      'Mois : novembre 2026',
      'Salaire de base : 1 450,750',
      'Salaire brut : 1 570,875',
      'Retenues : 200,000',
      'Salaire net : 1 370,875',
      'Devise : TND',
      expect.stringMatching(/^Émise le : 30 nov\. 2026.*10:00$/),
      'Lignes : Libellé : Prime de rentrée ; Type : Gain ; Montant : 120,125 | ' +
        'Libellé : Avance ; Type : Retenue ; Montant : 200,000',
    ]);
  });

  it('says what a line did to the net', () => {
    expect(read(LINE_ADDED)).toEqual([
      'Employé : Olfa Ben Ali',
      'Mois : novembre 2026',
      'Ligne : Libellé : Prime de rentrée ; Type : Gain ; Montant : 120,125',
      'Net avant : 1 450,750',
      'Net après : 1 570,875',
    ]);
  });

  it('says it in the language of the reader', () => {
    expect(read(LINE_ADDED, 'en')).toEqual([
      'Employee : Olfa Ben Ali',
      'Month : November 2026',
      'Line : Item: Prime de rentrée; Type: Earning; Amount: 120.125',
      'Net before : 1,450.750',
      'Net after : 1,570.875',
    ]);
    expect(read(LINE_ADDED, 'es').slice(1)).toEqual([
      'Mes : noviembre de 2026',
      'Línea : Concepto: Prime de rentrée; Tipo: Devengo; Importe: 120,125',
      'Neto antes : 1450,750',
      'Neto después : 1570,875',
    ]);
    expect(read(LINE_ADDED, 'ar').slice(1)).toEqual([
      'الشهر : نوفمبر 2026',
      // What was typed in French keeps its order inside the Arabic sentence.
      'السطر : البيان: \u2068Prime de rentrée\u2069؛ النوع: \u2068استحقاق\u2069؛ المبلغ: \u2068120,125\u2069',
      'الصافي قبل التعديل : 1.450,750',
      'الصافي بعد التعديل : 1.570,875',
    ]);
  });

  it('says what changed in a contract', () => {
    const values = {
      type: { from: 'VACATAIRE', to: 'TEMPS_PARTIEL' },
      baseSalary: { from: '900', to: '1450.75' },
      weeklyHours: { from: null, to: 20 },
    };

    expect(read({ employeeId: EMPLOYEE, fields: Object.keys(values), values })).toEqual([
      'Employé : Olfa Ben Ali',
      'Type : Vacataire → Temps partiel',
      'Salaire de base : 900,000 → 1 450,750',
      'Heures par semaine : vide → 20',
    ]);
  });

  it('says that a leave went with the account, under the name of its state on the leave page', () => {
    const details = {
      leaveId: UNNAMED,
      employeeId: EMPLOYEE,
      startDate: '2026-07-01',
      endDate: '2026-07-10',
      statusBefore: 'APPROVED',
      because: 'account_closed',
    };

    expect(read(details)).toEqual([
      'Employé : Olfa Ben Ali',
      'Cause : Désactivation du compte',
      'Début : 01/07/2026',
      'Fin : 10/07/2026',
      'Statut précédent : Approuvé',
    ]);
    expect(actionName('leave.approved', forDirector('fr').t)).toBe('Congé approuvé');
  });

  it('names the subjects that a teacher was given', () => {
    expect(read({ accountId: EMPLOYEE, before: [], after: [MATHS] })).toEqual([
      'Compte : Olfa Ben Ali',
      'Après : Mathématiques',
    ]);
  });
});

describe('What the journal says of the look and of the profile', () => {
  it('lets the direction look for what was done to the look of the school', () => {
    expect(actionGroups(forDirector('fr').t, false)).toContainEqual({
      label: 'Apparence',
      beginning: 'tenant.',
      actions: [
        { action: 'tenant.brand.updated', name: "Apparence de l'établissement modifiée" },
        { action: 'tenant.brand.reset', name: "Retour à l'apparence de Klasso" },
      ],
    });
  });

  it('shows the colours before and after, and names the pictures', () => {
    const details = {
      fields: ['primaryColor', 'emailHeaderColor', 'logoUrl', 'faviconUrl'],
      values: {
        primaryColor: { from: '#4f46e5', to: '#0b7375' },
        emailHeaderColor: { from: '#4f46e5', to: '#0b7375' },
      },
    };

    expect(read(details)).toEqual([
      'Couleur principale : #4f46e5 → #0b7375',
      'En-tête des e-mails : #4f46e5 → #0b7375',
      'Logo : contenu non conservé',
      "Icône de l'onglet du navigateur : contenu non conservé",
    ]);
  });

  it('names the settings of a profile', () => {
    const updatedFields = ['locale', 'pushEnabled', 'emailNotificationsEnabled'];

    expect(read({ updatedFields })).toEqual([
      'Langue : contenu non conservé',
      'Notifications push (mobile) : contenu non conservé',
      'Notifications par e-mail : contenu non conservé',
    ]);
  });

  it('does not count for a school what somebody took of their own data', () => {
    expect(read({ contents: { messagesSent: 12, sessions: 2 } })).toEqual([]);
  });
});

it('writes as they are what only looks like an amount or a month', () => {
  expect(read({ amount: '12 dinars', badgeNumber: '2026-11' })).toEqual([
    'Badge : 2026-11',
    'Montant : 12 dinars',
  ]);
});
