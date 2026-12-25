/** What only the family is told of its children. */
import { formatMoney, ofName } from '@ecole-saas/shared';
import { TenantType } from '@prisma/client';

import { fromDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { instantAt } from '../demo-clock';
import { DEMO_PARENT } from '../demo-school';
import { asDate, dayOf, latest, type Notice, type NoticeReader, type Told } from './notice';

const ofFamily =
  (tell: (told: Told) => Omit<Notice, 'to'>[]): NoticeReader =>
  (told) =>
    tell(told).map((notice) => ({ ...notice, to: told.school.accountId(DEMO_PARENT) }));

const ofRegister = ofFamily(({ rows, school }) =>
  school.children.flatMap(({ id: childId, fullName }) =>
    (rows.Attendance ?? [])
      .filter(({ studentId, status }) => studentId === childId && status !== 'PRESENT')
      .map(({ id, status, date, createdAt }) => {
        const notice = { about: id, type: 'ATTENDANCE' as const, at: asDate(createdAt) };
        if (status === 'LATE') {
          return {
            ...notice,
            title: `Retard signalé pour ${fullName}`,
            body: `Un retard a été enregistré pour ${fullName} le ${dayOf(date)}.`,
            data: { studentName: fullName },
          };
        }
        const justified = status === 'EXCUSED';
        return {
          ...notice,
          title: `Absence signalée pour ${fullName}`,
          body: `Une absence ${justified ? 'justifiée' : 'non justifiée'} a été enregistrée pour ${fullName} le ${dayOf(date)}.`,
          data: { studentName: fullName, justified },
        };
      }),
  ),
);

const ofMarks = ofFamily(({ rows, school }) =>
  school.children.flatMap(({ id: childId, fullName }) =>
    latest(
      (rows.Grade ?? []).filter(({ studentId }) => studentId === childId),
      ({ createdAt }) => createdAt,
    ).map(({ id = '', evaluationId, createdAt }) => {
      const test = rows.Evaluation?.find((candidate) => candidate.id === evaluationId);
      const course = rows.Subject?.find((candidate) => candidate.id === test?.subjectId)?.name;
      const term = rows.GradePeriod?.find(({ id: termId }) => termId === test?.gradePeriodId)?.name;
      return {
        about: id,
        type: 'GRADE' as const,
        title: `Nouvelle note : ${course}`,
        body: `Une nouvelle note en ${course} a été publiée pour ${fullName} (${term}).`,
        data: { studentName: fullName, subjectName: course, periodName: term },
        at: asDate(createdAt),
      };
    }),
  ),
);

const REMINDED_AT = '10:30';
const REMINDED_DAYS_AGO = 2;

/** The instalment to come has just been billed, the one before is late. */
const ofInvoices = ofFamily(({ rows, school }) => {
  const [{ id: childId, fullName }] = school.children;
  const owed = (rows.FeeAssignment ?? []).filter(({ studentId }) => studentId === childId);
  const billed = (rows.Invoice ?? [])
    .filter(({ studentId, status }) => studentId === childId && status === 'PENDING')
    .slice(0, 1)
    .map(({ id = '', amount, createdAt }) => ({
      about: id,
      type: 'INVOICE' as const,
      title: 'Nouvelle facture',
      body: `Une nouvelle facture d’un montant de ${formatMoney(Number(amount))} a été émise pour ${fullName}.`,
      data: { studentName: fullName, amount: Number(amount), invoiceId: id },
      at: asDate(createdAt),
    }));
  const late = (rows.FeeInstallment ?? [])
    .filter(({ status }) => status === 'OVERDUE')
    .flatMap(({ id, assignmentId, label, amount, dueDate }) => {
      const fee = rows.FeeType?.find(
        (type) => type.id === owed.find((assignment) => assignment.id === assignmentId)?.feeTypeId,
      );
      if (!fee) return [];
      return {
        about: id,
        type: 'PAYMENT_REMINDER' as const,
        title: 'Rappel de paiement',
        body: `${fee.name} (${label}) pour ${fullName} : ${formatMoney(Number(amount))}, à régler pour le ${dayOf(dueDate)}.`,
        data: { installmentId: id },
        at: instantAt(school.clock.pastDays[REMINDED_DAYS_AGO - 1], REMINDED_AT),
      };
    });
  return [...billed, ...late];
});

const ofObservations = ofFamily(({ rows, school }) =>
  school.children.flatMap((child) =>
    latest(
      (rows.Observation ?? []).filter((row) => row.studentId === child.id && row.visibleToParent),
      ({ observedAt }) => observedAt,
    ).map(({ id, title, observedAt }) => ({
      about: id,
      type: 'OBSERVATION' as const,
      title: 'Nouvelle observation',
      body: title,
      data: { studentId: child.id },
      at: asDate(observedAt),
    })),
  ),
);

const ofReports = ofFamily(({ rows, school }) =>
  (rows.ActivityReport ?? []).flatMap(({ id, activityId, title, generatedAt }) => {
    const activity = rows.Activity?.find((candidate) => candidate.id === activityId);
    if (!activity || !school.children.some(({ classId }) => classId === activity.classId))
      return [];
    return {
      about: id,
      type: 'ACTIVITY_REPORT' as const,
      title: `Rapport : ${activity.name}`,
      body: title,
      data: { activityId },
      at: asDate(generatedAt),
    };
  }),
);

const SEVERITY = { MINOR: 'mineur', MAJOR: 'majeur', SUSPENSION: 'suspension' } as const;

const ofIncidents = ofFamily(({ rows, school }) =>
  school.children.flatMap(({ id: childId, fullName }) =>
    (rows.DisciplineIncident ?? [])
      .filter(({ studentId }) => studentId === childId)
      .map(({ id, type: severity, createdAt }) => ({
        about: id,
        type: 'SYSTEM' as const,
        title: `Incident de discipline — ${fullName}`,
        body: `Un incident de discipline (${SEVERITY[severity]}) a été enregistré pour ${fullName}.`,
        data: { studentName: fullName, severity },
        at: asDate(createdAt),
      })),
  ),
);

/** The journal is a page of the kindergarten. */
const ofJournal = ofFamily(({ rows, school }) => {
  if (school.plan.type !== TenantType.KINDERGARTEN) return [];
  const { now } = school.clock;
  return school.children.flatMap((child) =>
    latest(
      (rows.DailyLogEntry ?? []).filter(
        ({ studentId, createdAt }) => studentId === child.id && asDate(createdAt) < now,
      ),
      ({ date }) => date,
    ).map(({ id, date, createdAt }) => ({
      about: id,
      type: 'SYSTEM' as const,
      title: `La journée ${ofName(child.fullName)}`,
      body: `Le journal du ${dayOf(date)} est prêt pour ${child.fullName}.`,
      data: { kind: 'journal', studentId: child.id, date: fromDateColumn(asDate(date)) },
      at: asDate(createdAt),
    })),
  );
});

export const NOTICES_OF_FAMILY: NoticeReader[] = [
  ofRegister,
  ofMarks,
  ofInvoices,
  ofObservations,
  ofReports,
  ofIncidents,
  ofJournal,
];
