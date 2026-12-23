/** The homework of each class: what is due this week, and who handed in the last ones. */
import { SubmissionStatus } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { addDays, instantAt, weekdayOf } from '../demo-clock';
import { classOf, type DemoClass, type DemoSchool } from '../demo-school';
import { draw, drawFrom } from '../draw';
import type { RowOf, SchoolRows } from '../school-rows';
import { lessonDayBefore, lessonDayFrom, subjectsOf, type SubjectKey } from './subjects';

interface HomeworkPlan {
  key: string;
  classKey: string;
  subject: SubjectKey;
  title: string;
  instructions: string;
  /** From the first lesson after so many school days, or the last one before so many. */
  on: number;
}

const HOMEWORK: HomeworkPlan[] = [
  {
    key: 'sound',
    classKey: 'cpa',
    subject: 'F',
    title: 'Lire la page du son « ou »',
    instructions:
      'Lire la page 24 à voix haute avec un adulte, puis recopier trois mots où l’on entend « ou ».',
    on: 1,
  },
  {
    key: 'poem',
    classKey: 'cpa',
    subject: 'A',
    title: 'محفوظة : مدرستي',
    instructions: 'احفظ المقطع الأول من المحفوظة واستعد لإلقائه أمام القسم.',
    on: 2,
  },
  {
    key: 'sums',
    classKey: 'cpa',
    subject: 'M',
    title: 'Additions jusqu’à 20',
    instructions: 'Exercices 3 et 4 du cahier. Compter sur ses doigts est permis.',
    on: -2,
  },
  {
    key: 'verbs',
    classKey: 'ce1b',
    subject: 'F',
    title: 'Conjuguer au présent',
    instructions: 'Conjuguer « jouer » et « chanter » au présent, à toutes les personnes.',
    on: 1,
  },
  {
    key: 'market',
    classKey: 'ce1b',
    subject: 'A',
    title: 'قراءة نص : في السوق',
    instructions: 'اقرأ النص مرتين ثم أجب عن السؤالين الأول والثاني.',
    on: 2,
  },
  {
    key: 'words',
    classKey: 'ce1b',
    subject: 'F',
    title: 'Dix mots à savoir écrire',
    instructions: 'Apprendre les dix mots de la liste. Ils seront dictés en classe.',
    on: -2,
  },
  {
    key: 'house',
    classKey: 'ce2a',
    subject: 'F',
    title: 'Décrire sa maison',
    instructions: 'Écrire cinq phrases pour décrire sa maison ou celle de ses grands-parents.',
    on: 1,
  },
  {
    key: 'family',
    classKey: 'ce2a',
    subject: 'G',
    title: 'My family',
    instructions: 'Write four sentences about your family. Draw them if you like.',
    on: 2,
  },
  {
    key: 'coins',
    classKey: 'ce2a',
    subject: 'M',
    title: 'Rendre la monnaie',
    instructions: 'Les trois problèmes de la page 41, avec une phrase pour répondre.',
    on: -2,
  },
];

const GIVEN_AT = '15:20';
const HANDED_IN_AT = '08:10';
const GIVEN_DAYS_BEFORE = 4;

const REMARKS = [
  'Très bien.',
  'Bon travail, écriture à soigner.',
  'Juste, mais des mots oubliés.',
  'À revoir ensemble en classe.',
];
/** Out of ten pupils: seven on time, two late, one who did not hand it in. */
const ON_TIME = 7;
const LATE = 9;

export function homeworkRows(school: DemoSchool): SchoolRows {
  const homework = HOMEWORK.map((plan) => {
    const group = classOf(school, plan.classKey);
    return { plan, group, row: homeworkRow(school, group, plan) };
  });
  return {
    Homework: homework.map(({ row }) => row),
    HomeworkSubmission: homework
      .filter(({ plan }) => plan.on < 0)
      .flatMap(({ plan, group, row }) => submissionRows(school, group, plan, dueDayOf(row))),
  };
}

const dueDayOf = ({ dueDate }: RowOf<'Homework'>): string =>
  new Date(dueDate).toISOString().slice(0, 10);

function homeworkRow(
  school: DemoSchool,
  group: DemoClass,
  { key, subject, title, instructions, on }: HomeworkPlan,
): RowOf<'Homework'> {
  const { nextDays, pastDays } = school.clock;
  const taught = subjectsOf(school, group).find((candidate) => candidate.key === subject);
  const dueDay =
    on > 0
      ? lessonDayFrom(nextDays[on - 1], subject, group)
      : lessonDayBefore(pastDays[-on - 1], subject, group);
  const givenDay = on > 0 ? pastDays[0] : addDays(dueDay, -GIVEN_DAYS_BEFORE);
  return {
    id: school.rowId('homework', key),
    classId: group.id,
    subjectId: taught?.id,
    createdById: taught?.teacherId ?? group.teacherId,
    title,
    instructions,
    dueDate: toDateColumn(dueDay),
    createdAt: instantAt(givenDay, GIVEN_AT),
  };
}

function submissionRows(
  school: DemoSchool,
  group: DemoClass,
  { key }: HomeworkPlan,
  dueDay: string,
): RowOf<'HomeworkSubmission'>[] {
  const dayAfter = addDays(dueDay, weekdayOf(dueDay) === SATURDAY ? 2 : 1);
  return group.pupils.map((pupil) => {
    const about = `${key} ${pupil.key}`;
    const luck = draw(about, 1, 10);
    const status = statusOf(luck);
    const day = status === SubmissionStatus.LATE ? dayAfter : dueDay;
    const isIn = status !== SubmissionStatus.PENDING;
    return {
      id: school.rowId('answer', key, pupil.key),
      homeworkId: school.rowId('homework', key),
      studentId: pupil.id,
      status,
      submittedAt: isIn ? instantAt(day, HANDED_IN_AT) : null,
      feedback: isIn ? drawFrom(`${about} remark`, REMARKS) : null,
    };
  });
}

const SATURDAY = 6;

function statusOf(luck: number): SubmissionStatus {
  if (luck <= ON_TIME) return SubmissionStatus.SUBMITTED;
  return luck <= LATE ? SubmissionStatus.LATE : SubmissionStatus.PENDING;
}
