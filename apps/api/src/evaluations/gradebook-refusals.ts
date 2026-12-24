import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

const frenchNumber = (value: number): string => String(value).replace('.', ',');

/** "2 évaluations et 1 devoir", without the kind there is none of. */
function usesOf(evaluations: number, homeworks: number): string {
  return [
    { count: evaluations, word: 'évaluation' },
    { count: homeworks, word: 'devoir' },
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, word }) => `${count} ${word}${count > 1 ? 's' : ''}`)
    .join(' et ');
}

/**
 * Why the gradebook says no. The web translates the code; the mobile app shows
 * the sentence as it is, so it tells the user what is wrong and what to do.
 */
export const refuse = {
  noSchool: () =>
    new ForbiddenException({
      code: 'TENANT_REQUIRED',
      message: "Ce compte n'est rattaché à aucun établissement.",
    }),
  notAssigned: () =>
    new ForbiddenException({
      code: 'NOT_ASSIGNED_TO_CLASS',
      message: "Vous n'êtes pas affecté à cette classe.",
    }),
  evaluationNotFound: () =>
    new NotFoundException({
      code: 'EVALUATION_NOT_FOUND',
      message: "Cette évaluation n'existe plus.",
    }),
  classNotFound: () =>
    new NotFoundException({ code: 'CLASS_NOT_FOUND', message: "Cette classe n'existe plus." }),
  subjectNotFound: () =>
    new NotFoundException({ code: 'SUBJECT_NOT_FOUND', message: "Cette matière n'existe plus." }),
  periodNotFound: () =>
    new NotFoundException({ code: 'PERIOD_NOT_FOUND', message: "Cette période n'existe plus." }),
  periodDatesReversed: () =>
    new BadRequestException({
      code: 'INVALID_DATE_RANGE',
      message: 'La date de fin doit être après la date de début.',
    }),
  periodNameTaken: () =>
    new BadRequestException({
      code: 'PERIOD_ALREADY_EXISTS',
      message: 'Une période porte déjà ce nom pour cette année scolaire.',
    }),
  periodInUse: () =>
    new BadRequestException({
      code: 'PERIOD_IN_USE',
      message:
        'Cette période contient des évaluations ou des bulletins : elle ne peut pas être supprimée.',
    }),
  subjectNameTaken: () =>
    new BadRequestException({
      code: 'SUBJECT_ALREADY_EXISTS',
      message: 'Une matière porte déjà ce nom. Vérifiez aussi les matières archivées.',
    }),
  subjectInUse: (evaluations: number, homeworks: number) =>
    new ConflictException({
      code: 'SUBJECT_IN_USE',
      message: `Cette matière sert déjà à ${usesOf(evaluations, homeworks)} : vous pouvez l'archiver, pas la supprimer. Les notes seront conservées.`,
      evaluations,
      homeworks,
    }),
  studentNotFound: () =>
    new NotFoundException({ code: 'STUDENT_NOT_FOUND', message: "Cet élève n'existe plus." }),
  gradeNotFound: () =>
    new NotFoundException({ code: 'GRADE_NOT_FOUND', message: "Cette note n'existe plus." }),
  periodClosed: () =>
    new BadRequestException({
      code: 'PERIOD_CLOSED',
      message:
        'Cette période est clôturée : ses évaluations et ses notes ne peuvent plus être modifiées.',
    }),
  periodOfAnotherYear: (classYear: string, periodYear: string) =>
    new BadRequestException({
      code: 'PERIOD_YEAR_MISMATCH',
      message: `La classe est de l'année ${classYear} et la période de l'année ${periodYear}. Choisissez une période de la même année.`,
    }),
  invalidScale: () =>
    new BadRequestException({
      code: 'INVALID_MAX_SCORE',
      message: 'Le barème doit être supérieur à 0.',
    }),
  scaleInUse: () =>
    new ConflictException({
      code: 'EVALUATION_HAS_GRADES',
      message:
        "Des notes sont déjà saisies : le barème ne peut plus changer. Supprimez d'abord ces notes, ou créez une autre évaluation avec le bon barème.",
    }),
  scoreOutOfRange: (maxScore: number) =>
    new BadRequestException({
      code: 'SCORE_OUT_OF_RANGE',
      message: `La note doit être comprise entre 0 et ${frenchNumber(maxScore)}.`,
    }),
  studentNotInClass: () =>
    new BadRequestException({
      code: 'STUDENT_NOT_IN_CLASS',
      message: "Cet élève n'est pas inscrit dans la classe de cette évaluation.",
    }),
};
