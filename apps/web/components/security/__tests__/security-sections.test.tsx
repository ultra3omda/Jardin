import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { SafetyDrill, SecurityIncident, VisitorLog } from '@/lib/api/security';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { DrillsSection } from '../drills-section';
import { IncidentsSection } from '../incidents-section';
import { VisitorsSection } from '../visitors-section';

const written = { recordedById: 'u1', createdAt: '', updatedAt: '' };

const VISITOR: VisitorLog = {
  id: 'p1',
  visitorName: 'Mme Gharbi',
  reason: null,
  checkInAt: '2026-12-23T04:30:00.000Z',
  checkOutAt: '2026-12-23T05:00:00.000Z',
  badgeNumber: null,
  ...written,
};

const INCIDENT: SecurityIncident = {
  id: 'i1',
  type: 'THEFT',
  severity: 'LOW',
  location: 'Cour',
  occurredAt: '2026-12-23T04:30:00.000Z',
  description: 'Vélo volé',
  status: 'OPEN',
  resolutionNote: null,
  resolvedAt: null,
  reportedById: 'u1',
  resolvedById: null,
  createdAt: '',
  updatedAt: '',
};

const DRILL: SafetyDrill = {
  id: 'd1',
  type: 'FIRE',
  conductedAt: '2026-12-23T04:30:00.000Z',
  durationMin: 12,
  notes: null,
  ...written,
};

const AT_THE_SCHOOL = /23 déc\. 2026.* 08:30/;

/** Shows a register that already holds one entry. */
function open(path: string, entry: { id: string }, section: JSX.Element) {
  const register = fakeRegister(path, [entry]);
  fakeSchoolApi(register.routes);
  renderScreen(section);
  return { user: userEvent.setup(), writes: register.writes };
}

const setField = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  // Not the time zone of any computer that runs this test: only the school's can be right.
  useAuthStore.setState({ tenant: { timezone: 'Asia/Dubai' } as AuthTenant });
});
afterEach(closeSchool);

describe('Visiteurs', () => {
  it('records the arrival on the clock of the school, without a departure', async () => {
    const { user, writes } = open('/api/visitor-logs', VISITOR, <VisitorsSection />);
    expect(await screen.findByText(AT_THE_SCHOOL)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Nouveau visiteur' }));
    await user.type(screen.getByLabelText('Visiteur'), 'M. Trabelsi');
    setField('Entrée', '2026-12-24T14:00');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    const body = writes[0]!.body as Record<string, unknown>;
    expect(body.checkInAt).toBe('2026-12-24T10:00:00.000Z');
    expect(body).not.toHaveProperty('checkOutAt');
  });

  it('erases a departure typed by mistake', async () => {
    const { user, writes } = open('/api/visitor-logs', VISITOR, <VisitorsSection />);
    await user.click(await screen.findByRole('button', { name: /^Modifier/ }));
    expect(screen.getByLabelText('Entrée')).toHaveValue('2026-12-23T08:30');
    expect(screen.getByLabelText('Sortie')).toHaveValue('2026-12-23T09:00');

    setField('Sortie', '');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]!.body).toMatchObject({ checkInAt: VISITOR.checkInAt, checkOutAt: null });
  });
});

describe('Incidents', () => {
  it('shows, edits and records the time of the school', async () => {
    const { user, writes } = open('/api/security-incidents', INCIDENT, <IncidentsSection />);
    expect(await screen.findByText(AT_THE_SCHOOL)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Modifier/ }));
    expect(screen.getByLabelText('Date et heure')).toHaveValue('2026-12-23T08:30');

    setField('Date et heure', '2026-12-23T09:30');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]!.body).toMatchObject({ occurredAt: '2026-12-23T05:30:00.000Z' });
  });
});

describe('Exercices', () => {
  it('shows and edits the time of the school, and can remove the duration', async () => {
    const { user, writes } = open('/api/safety-drills', DRILL, <DrillsSection />);
    expect(await screen.findByText(AT_THE_SCHOOL)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Modifier/ }));
    expect(screen.getByLabelText('Date et heure')).toHaveValue('2026-12-23T08:30');

    await user.clear(screen.getByLabelText('Durée (minutes)'));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]!.body).toMatchObject({
      conductedAt: DRILL.conductedAt,
      durationMin: null,
    });
  });
});
