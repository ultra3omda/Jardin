import type { PrismaClient } from '@prisma/client';
import type { Response } from 'supertest';

import type { AccountsHarness } from './accounts-harness';
import { exampleRequest, type Pick, type Target } from './requests';
import type { Route } from './routes';
import { emailOf, PEOPLE, type Family, type Person, type School } from './school';
import { fingerprintOf } from './school-data';

/** Somebody of a school who calls a route. */
export interface Visit {
  route: Route;
  role: Person;
  /** The school of the visitor, that no other visit uses. */
  school: School;
}

export interface VisitReport {
  /** What crossed a boundary: a row of somebody else that was shown, used or changed. */
  breaches: string[];
  /** The answer to the visitor who only names rows of their own school. */
  own: Response;
}

const CLASSES_FILE = 'Nom,Niveau,Année scolaire\nCP-Z,CP,2025-2026\n';
/** The import of the pupils reads its own columns; the others import classes here. */
const FILES: Record<string, string> = {
  'POST /students/bulk-import':
    'Prénom,Nom,Date de naissance,Sexe,Classe,Email parent\nLina,Essai,2018-05-12,F,CP-Z,lina@boundaries.test\n',
};

/** Any address may be typed there, even the one of somebody of another school. */
const FREE_TEXTS = ['body.parentEmail'];

/** What a row must be for a route to accept it, when a new row is something else. */
const STATES: Record<
  string,
  (db: PrismaClient, tenantId: string, isSet: boolean) => Promise<unknown>
> = {
  'GET /cash-register/closures/:id': (db, tenantId, isSet) =>
    db.cashRegisterSession.updateMany({
      where: { tenantId },
      data: isSet ? { status: 'CLOSED', closedAt: new Date() } : { status: 'OPEN', closedAt: null },
    }),
  'POST /hr/payslips/:id/cancel': (db, tenantId, isSet) =>
    db.payslip.updateMany({
      where: { tenantId },
      data: { status: isSet ? 'ISSUED' : 'DRAFT' },
    }),
  'POST /students/:id/restore': (db, tenantId, isSet) =>
    db.student.updateMany({
      where: { tenantId },
      data: { deletedAt: isSet ? new Date() : null },
    }),
};

/** Puts the rows of a school in the state a route expects, or back as they were. */
export async function setState(
  db: PrismaClient,
  { name }: Route,
  { tenantId }: School,
  isSet = true,
): Promise<void> {
  await STATES[name]?.(db, tenantId, isSet);
}

/** The people of a school that a route lets in. */
export function visitorsOf({ access }: Route): Person[] {
  if (access === 'public') return [];
  return PEOPLE.filter((role) => access === 'signed-in' || access.includes(role));
}

/**
 * Calls a route with an id of a stranger in the place of each id it takes, one
 * at a time, then with ids of the visitor's own school only.
 */
export async function visit(
  harness: AccountsHarness,
  { route, role, school }: Visit,
  other: School,
): Promise<VisitReport> {
  const { one, two } = school.families;
  // The second family of the school is as much of a stranger to a parent.
  const strangers = role === 'PARENT' ? [other.families.one, two] : [other.families.one];
  const { accessToken } = await harness.login({ email: emailOf(one.rows[role]) });
  const call = (pick: Pick): Promise<Response> => send(harness, route, accessToken, pick);
  const breaches: string[] = [];

  for (const stranger of strangers) {
    for (const [place, target] of placesOf(route)) {
      const id = stranger.rows[target];
      if (id === one.rows[target]) continue;
      const before = await dataOf(harness, school);
      const answer = await call((wanted, at) => (at === place ? id : one.rows[wanted]));
      const isHarmless =
        isRefusal(answer, place) || (answer.ok && before === (await dataOf(harness, school)));
      if (!isHarmless || shows(answer, stranger, id)) {
        breaches.push(`${role} may use ${place} = ${id}: ${describeAnswer(answer)}`);
      }
    }
  }

  const own = await call((target) => one.rows[target]);
  for (const stranger of strangers) {
    if (shows(own, stranger)) breaches.push(`${role} is shown ${excerpt(own.text, stranger.mark)}`);
  }
  return { breaches, own };
}

export function describeAnswer({ status, text }: Response): string {
  return `${status} ${text?.slice(0, 200) ?? ''}`.trim();
}

/** A filter that matches nothing answers an empty list; everything else is refused. */
function isRefusal({ ok, status }: Response, place: string): boolean {
  const isOpen = place.startsWith('query.') || FREE_TEXTS.includes(place);
  return (status >= 400 && status < 500) || (ok && isOpen);
}

/**
 * All that a school holds, but for the traces of who did what. An action on
 * several rows may leave out those it does not know and answer that all is
 * well, as long as nothing changed.
 */
async function dataOf({ prisma }: AccountsHarness, school: School): Promise<string> {
  const tables = Object.entries(await fingerprintOf(prisma, school));
  return JSON.stringify(tables.filter(([name]) => name !== 'AuditLog'));
}

/** Whether an answer holds anything of somebody else, but for the id that was sent. */
function shows({ text }: Response, { mark }: Family, sentId = mark): boolean {
  return (text ?? '').replaceAll(sentId, sentId === mark ? mark : '').includes(mark);
}

function excerpt(text: string, mark: string): string {
  const position = text.indexOf(mark);
  return `…${text.slice(Math.max(0, position - 60), position + mark.length + 60)}…`;
}

function placesOf(route: Route): Array<[place: string, target: Target]> {
  const places: Array<[string, Target]> = [];
  exampleRequest(route, (target, place) => {
    places.push([place, target]);
    return '';
  });
  return places;
}

async function send(
  { http }: AccountsHarness,
  route: Route,
  accessToken: string,
  pick: Pick,
): Promise<Response> {
  const { path, query, body } = exampleRequest(route, pick);
  const request = http[route.method](`/api${path}`)
    .set('Authorization', `Bearer ${accessToken}`)
    .query(query);
  if (route.takesFile) {
    return request.attach('file', Buffer.from(FILES[route.name] ?? CLASSES_FILE), 'fichier.csv');
  }
  return request.send(body);
}
