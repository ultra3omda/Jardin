/** What people write is read as they wrote it, whatever its length and its language. */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { fakeSchoolApi, signIn, signOut } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Activity } from '@/lib/api/activities';
import type { DisciplineIncident } from '@/lib/api/discipline';
import type { ChildHomework } from '@/lib/api/homework';
import type { Observation } from '@/lib/api/observations';
import { ActivityCard } from '../activities/activity-card';
import { IncidentTable } from '../discipline/incident-table';
import { FamilyHomework } from '../homework/family-homework';
import { ObservationCard } from '../observations/observation-card';

const LAST_WORDS = 'La fin du récit.';
const LONG = `${'Un récit assez long pour gêner. '.repeat(20)}${LAST_WORDS}`;
/** As schools here write: a paragraph in each language. */
const TWO_LANGUAGES = 'Rendez-vous à 9 h.\nالموعد على الساعة التاسعة.';

const activity = (description: string) =>
  ({
    id: 'a1',
    name: 'Sortie au zoo',
    category: 'OUTING',
    participantCount: 3,
    description,
  }) as Activity;
const observation = (content: string) =>
  ({
    id: 'o1',
    title: 'Les couleurs',
    category: 'COGNITIF',
    studentName: 'Lina Ben Ali',
    observedAt: '2026-10-15T09:00:00.000Z',
    media: [] as Observation['media'],
    content,
  }) as Observation;
const incident = (description: string) =>
  ({
    id: 'd1',
    studentName: 'Lina Ben Ali',
    type: 'MINOR',
    status: 'OPEN',
    occurredAt: '2026-10-15T00:00:00.000Z',
    sanction: null,
    description,
  }) as DisciplineIncident;
const homework = (instructions: string) =>
  ({
    id: 'h1',
    studentId: 's1',
    studentName: 'Lina Ben Ali',
    className: 'CP-A',
    title: 'Lecture',
    dueDate: '2026-10-22T00:00:00.000Z',
    status: 'PENDING',
    recorded: false,
    instructions,
  }) as ChildHomework;

/** Each place where a text written by somebody is one entry among others. */
const PLACES: [name: string, title: string, page: (text: string) => ReactElement][] = [
  ['an activity', 'Sortie au zoo', (text) => <ActivityCard activity={activity(text)} />],
  ['an observation', 'Les couleurs', (text) => <ObservationCard observation={observation(text)} />],
  [
    'an incident',
    'Lina Ben Ali, 15/10/2026',
    (text) => <IncidentTable incidents={[incident(text)]} />,
  ],
  [
    'homework',
    'Lecture',
    (text) => {
      signIn('PARENT');
      fakeSchoolApi({
        '/api/homework/my-children': () => ({ items: [homework(text)], total: 1 }),
      });
      return <FamilyHomework />;
    },
  ],
];

afterEach(signOut);

describe.each(PLACES)('the text of %s', (_, title, page) => {
  it('starts with its beginning when it is long, and gives the rest on request', async () => {
    renderScreen(page(LONG));

    // An incident has its text twice: under the name on a phone, in its column on a wide screen.
    const [more] = await screen.findAllByRole('button', { name: `Lire la suite de « ${title} »` });
    expect(screen.queryByText(new RegExp(LAST_WORDS))).toBeNull();

    await userEvent.click(more!);

    expect(screen.getByText(new RegExp(LAST_WORDS))).toBeInTheDocument();
  });

  it('gives each paragraph the direction of its own language', async () => {
    renderScreen(page(TWO_LANGUAGES));

    const [text] = (await screen.findAllByText(/Rendez-vous à 9 h/)) as [HTMLElement];

    expect(text.textContent).toBe(TWO_LANGUAGES);
    expect(text).toHaveAttribute('dir', 'auto');
    expect(text.className).toContain('[unicode-bidi:plaintext]');
  });
});
