import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { HealthRecordsSection } from '@/components/health/health-records-section';
import { InfirmaryVisitsSection } from '@/components/health/infirmary-visits-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';
import { IncidentsSection } from '@/components/security/incidents-section';
import { RoutesSection } from '@/components/transport/routes-section';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';

const AT = '2026-12-23T08:30:00.000Z';

/** Shows a list of the school that holds these entries. */
function open(path: string, entries: Record<string, unknown>[], section: JSX.Element) {
  const items = entries.map((entry, index) => ({ id: `e${index}`, ...entry }));
  fakeSchoolApi({ [path]: () => ({ items, total: items.length, page: 1, pageSize: 25 }) });
  renderScreen(section);
}

/** The chip that says this word: what it means, whether it is filled, and its shape. */
function chip(word: string) {
  // The same chip stands under the name on a phone, and in its column on a wide screen.
  const [found] = screen.getAllByText(word) as [HTMLElement];
  return {
    meaning: found.getAttribute('data-status'),
    isFilled: /-solid\b/.test(found.className),
    hasShape: found.querySelector('svg') !== null,
  };
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('The states of school life: a shape, a word and the colour of what they mean', () => {
  it('says how grave a security incident is, and whether it is settled', async () => {
    const incident = { type: 'THEFT', occurredAt: AT, status: 'OPEN' };
    open(
      '/api/security-incidents',
      [
        { ...incident, location: 'Cour', severity: 'LOW' },
        { ...incident, location: 'Portail', severity: 'MEDIUM', status: 'RESOLVED' },
        { ...incident, location: 'Cantine', severity: 'HIGH' },
      ],
      <IncidentsSection />,
    );

    await screen.findByText('Cour');
    expect(chip('Faible')).toEqual({ meaning: 'info', isFilled: false, hasShape: true });
    expect(chip('Moyenne')).toEqual({ meaning: 'caution', isFilled: false, hasShape: true });
    // The gravest is filled: seen before it is read.
    expect(chip('Élevée')).toEqual({ meaning: 'negative', isFilled: true, hasShape: true });
    expect(chip('Résolu').meaning).toBe('positive');
    expect(screen.getAllByText('En cours').map((open) => open.getAttribute('data-status'))).toEqual(
      ['caution', 'caution'],
    );
  });

  it('says how a visit to the infirmary ended', async () => {
    const visit = { visitedAt: AT, reason: 'Fièvre' };
    open(
      '/api/infirmary-visits',
      [
        { ...visit, studentName: 'Lina Ben Ali', outcome: 'RETURNED_TO_CLASS' },
        { ...visit, studentName: 'Omar Mejri', outcome: 'SENT_HOME' },
        { ...visit, studentName: 'Sami Gharbi', outcome: 'REFERRED' },
        { ...visit, studentName: 'Nour Trabelsi', outcome: 'EMERGENCY' },
      ],
      <InfirmaryVisitsSection canManage />,
    );

    await screen.findByText('Lina Ben Ali');
    expect(chip('Retour en classe').meaning).toBe('positive');
    expect(chip('Retour à la maison').meaning).toBe('caution');
    expect(chip('Orientation vers un médecin').meaning).toBe('info');
    expect(chip('Urgence')).toEqual({ meaning: 'negative', isFilled: false, hasShape: true });
  });

  it('shows a booster with a date as planned, and nothing where none is', async () => {
    const vaccine = { vaccineName: 'DTP', administeredAt: '2026-01-05' };
    open(
      '/api/vaccinations',
      [
        { ...vaccine, studentName: 'Lina Ben Ali', nextDueAt: '2027-01-05' },
        { ...vaccine, studentName: 'Omar Mejri', nextDueAt: null },
      ],
      <VaccinationsSection canManage />,
    );

    await screen.findByText('Lina Ben Ali');
    expect(chip('05/01/2027')).toEqual({ meaning: 'info', isFilled: false, hasShape: true });
    expect(within(screen.getByRole('row', { name: /Omar Mejri/ })).getByText('—')).toBeVisible();
  });

  it('says whether a bus line runs, and writes its stops in the order of the journey', async () => {
    const line = {
      driverName: 'Hedi',
      driverPhone: '+216 20 000 001',
      vehiclePlate: null,
      departureTime: '07:00',
      returnTime: null,
      capacity: null,
      assignmentCount: 3,
    };
    const stops = [
      { id: 's1', name: 'Menzah', order: 0, pickupTime: '07:10' },
      { id: 's2', name: 'Ariana', order: 1, pickupTime: null },
    ];
    open(
      '/api/bus-routes',
      [
        { ...line, name: 'Ligne Nord', status: 'ACTIVE', stops },
        { ...line, name: 'Ligne Sud', status: 'INACTIVE', stops: [] },
      ],
      <RoutesSection canManage={false} />,
    );

    await screen.findByText('Ligne Nord');
    expect(chip('Active')).toEqual({ meaning: 'positive', isFilled: false, hasShape: true });
    expect(chip('Inactive').meaning).toBe('neutral');
    const [first, second] = within(screen.getAllByRole('list')[0]).getAllByRole('listitem');
    expect(first).toHaveTextContent('Menzah à 07:10');
    expect(second).toHaveTextContent('Ariana');
    // A parent calls the driver from the card.
    expect(screen.getAllByRole('link', { name: '+216 20 000 001' })[0]).toHaveAttribute(
      'href',
      'tel:+21620000001',
    );
    // Who only reads has no button there.
    expect(screen.queryAllByRole('button')).toEqual([]);
  });
});

describe('An allergy asks for an action: it is told from the rest by a shape and its word', () => {
  it('on the diet of a child, where what the child eats is written in ink', async () => {
    open(
      '/api/meal-plans',
      [
        { studentName: 'Lina Ben Ali', regime: 'HALAL', allergies: 'Arachides', active: true },
        { studentName: 'Omar Mejri', regime: 'STANDARD', allergies: null, active: false },
      ],
      <MealPlansSection canManage />,
    );

    const lina = within(await screen.findByRole('row', { name: /Lina Ben Ali/ }));
    const allergy = lina.getByText('Arachides');
    expect(allergy).toHaveClass('text-negative');
    expect(allergy.querySelector('svg')).not.toBeNull();
    // A diet is a kind of meal: no chip, no colour.
    for (const diet of lina.getAllByText('Halal')) expect(diet).not.toHaveAttribute('data-status');
    expect(lina.getByText('Actif')).toHaveAttribute('data-status', 'positive');
    const omar = within(screen.getByRole('row', { name: /Omar Mejri/ }));
    expect(omar.getByText('Inactif')).toHaveAttribute('data-status', 'neutral');
  });

  it('on the health record, with the treatment; the rest stays in ink', async () => {
    open(
      '/api/health-records',
      [
        {
          studentName: 'Lina Ben Ali',
          bloodType: 'O+',
          allergies: 'Arachides',
          medications: 'Ventoline',
          dietaryRestrictions: 'Sans porc',
          chronicConditions: null,
        },
      ],
      <HealthRecordsSection canManage />,
    );

    const card = within(await screen.findByRole('article'));
    for (const [label, text] of [
      ['Allergies :', 'Arachides'],
      ['Traitements :', 'Ventoline'],
    ]) {
      expect(card.getByText(label)).toHaveClass('text-negative');
      expect(card.getByText(text).querySelector('svg')).not.toBeNull();
    }
    expect(card.getByText('Régime alimentaire :')).not.toHaveClass('text-negative');
    expect(card.getByText('Sans porc').querySelector('svg')).toBeNull();
    // The blood group is a fact: its letters, named for a screen reader, without a colour.
    expect(card.getByText('O+').parentElement).toHaveTextContent('Groupe sanguin : O+');
  });
});
