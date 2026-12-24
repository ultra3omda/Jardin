/** Which tests the pupils of the primary school take, and on what day. */
import { addDays, type DemoClock, type DemoTerm } from '../demo-clock';
import type { DemoClass, DemoSchool } from '../demo-school';
import {
  lessonDayBefore,
  lessonDayFrom,
  subjectsOf,
  type SubjectKey,
  type TaughtSubject,
} from './subjects';

export interface PlannedTest {
  id: string;
  group: DemoClass;
  subject: TaughtSubject;
  term: DemoTerm;
  title: string;
  date: string;
  maxScore: number;
  /** Whether everybody has their mark, some do, or nobody took it yet. */
  marks: 'all' | 'some' | 'none';
}

const OUT_OF_TEN = 10;
const OUT_OF_TWENTY = 20;

/** Tests of each subject for the year so far, however many terms it has. */
const TITLES: Partial<Record<SubjectKey, string[]>> = {
  A: ['إملاء', 'قراءة', 'خط', 'محفوظات', 'تعبير شفوي', 'فهم نص مسموع'],
  F: [
    'Dictée de mots',
    'Lecture à voix haute',
    'Vocabulaire : la maison',
    'Comprendre un petit texte',
    'Récitation',
    'Écrire une phrase',
  ],
  M: [
    'Calcul mental',
    'Additions',
    'Petits problèmes',
    'Formes et figures',
    'Mesurer des longueurs',
    'Comparer des nombres',
  ],
  S: [
    'Les cinq sens',
    'Le corps humain',
    'Les animaux de la ferme',
    'Les saisons',
    'Les plantes',
    'L’eau autour de nous',
  ],
  G: ['Greetings', 'Numbers and colours', 'My family', 'Animals', 'At school', 'Food we like'],
  H: [
    'Lire un plan',
    'Carthage',
    'Les régions de la Tunisie',
    'Kairouan',
    'Le calendrier',
    'Les fêtes nationales',
  ],
};
const TESTS_PER_SUBJECT = 6;
const SHORT_TESTS = new Set(['إملاء', 'محفوظات', 'Dictée de mots', 'Récitation', 'Calcul mental']);

/** The test each class has just taken, and the one it prepares. */
const LATEST: Record<string, { key: SubjectKey; taken: string; next: string }> = {
  cpa: {
    key: 'F',
    taken: 'Dictée : les sons « ou » et « on »',
    next: 'Lecture : la petite graine',
  },
  ce1b: { key: 'F', taken: 'Le nom et le verbe', next: 'Dictée préparée' },
  ce2a: { key: 'M', taken: 'La multiplication par 2 et par 5', next: 'Problèmes à deux étapes' },
};

/** The first and the last days of a term have no test, nor have the days before the latest one. */
const TERM_MARGIN_DAYS = 7;
const FIRST_TEST_AFTER_DAYS = 5;
const LATEST_TEST_APART_DAYS = 4;

export function testsOf(school: DemoSchool): PlannedTest[] {
  return school.classes.flatMap((group) => {
    const graded = subjectsOf(school, group).filter(({ isGraded }) => isGraded);
    return [
      ...graded.flatMap((subject, i) => pastTests(school, group, subject, i / graded.length)),
      ...latestTests(school, group, graded),
    ];
  });
}

/** Six tests of a subject, shared between the terms that have begun. */
function pastTests(
  school: DemoSchool,
  group: DemoClass,
  subject: TaughtSubject,
  shift: number,
): PlannedTest[] {
  const { clock } = school;
  const begun = clock.terms.slice(0, clock.terms.indexOf(clock.term) + 1);
  const perTerm = TESTS_PER_SUBJECT / begun.length;
  const titles = TITLES[subject.key] ?? [];
  return begun.flatMap((term, t) => {
    const { from, to } = testDays(term, clock);
    const step = (Date.parse(to) - Date.parse(from)) / DAY_MS / perTerm;
    const wanted = Array.from({ length: perTerm }, (_, i) =>
      addDays(from, Math.round((i + shift) * step)),
    );
    return onLessonDays(wanted, subject.key, group).map((date, i) => {
      const title = titles[t * perTerm + i];
      return {
        id: school.rowId('eval', group.key, subject.key, t * perTerm + i + 1),
        group,
        subject,
        term,
        title,
        date,
        maxScore: SHORT_TESTS.has(title) ? OUT_OF_TEN : OUT_OF_TWENTY,
        marks: 'all' as const,
      };
    });
  });
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** A lesson of the subject for each of these days, in their order: never two tests in the same. */
function onLessonDays(wanted: string[], key: SubjectKey, group: DemoClass): string[] {
  return wanted.reduceRight<string[]>((later, day) => {
    const latest = later.length > 0 ? addDays(later[0], -1) : day;
    return [lessonDayBefore(day < latest ? day : latest, key, group), ...later];
  }, []);
}

/** The days of a term on which a test can already have been given. */
function testDays(
  term: DemoTerm,
  { term: running, today }: DemoClock,
): { from: string; to: string } {
  if (term === running) {
    return {
      from: addDays(term.startDate, FIRST_TEST_AFTER_DAYS),
      to: addDays(today, -LATEST_TEST_APART_DAYS),
    };
  }
  return {
    from: addDays(term.startDate, TERM_MARGIN_DAYS),
    to: addDays(term.endDate, -TERM_MARGIN_DAYS),
  };
}

function latestTests(school: DemoSchool, group: DemoClass, graded: TaughtSubject[]): PlannedTest[] {
  const { clock } = school;
  const { key, taken, next } = LATEST[group.key];
  const subject = graded.find((candidate) => candidate.key === key) ?? graded[0];
  const about = { group, subject, term: clock.term, maxScore: OUT_OF_TWENTY };
  return [
    {
      ...about,
      id: school.rowId('eval', group.key, 'taken'),
      title: taken,
      date: lessonDayBefore(addDays(clock.today, -1), subject.key, group),
      marks: 'some',
    },
    {
      ...about,
      id: school.rowId('eval', group.key, 'next'),
      title: next,
      date: lessonDayFrom(addDays(clock.today, 3), subject.key, group),
      marks: 'none',
    },
  ];
}
