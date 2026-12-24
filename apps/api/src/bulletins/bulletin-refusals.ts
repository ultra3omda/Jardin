import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

/** Why a report card cannot be shown or issued: a code for the web, a sentence for the app. */
export const refuseCard = {
  notYourChild: () =>
    new ForbiddenException({
      code: 'NOT_YOUR_CHILD',
      message: "Cet élève n'est pas rattaché à votre compte.",
    }),
  notIssued: () =>
    new NotFoundException({
      code: 'BULLETIN_NOT_ISSUED',
      message: "Ce bulletin n'est pas encore disponible : l'école ne l'a pas encore émis.",
    }),
  noGrades: () =>
    new BadRequestException({
      code: 'NO_GRADES_IN_PERIOD',
      message: "Cet élève n'a aucune note dans cette période : il n'y a pas de bulletin à émettre.",
    }),
  unreadable: () =>
    new ConflictException({
      code: 'BULLETIN_UNREADABLE',
      message: "Ce bulletin ne peut plus être affiché. L'école doit l'émettre à nouveau.",
    }),
};
