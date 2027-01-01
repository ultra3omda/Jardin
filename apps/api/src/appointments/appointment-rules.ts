import { AppointmentStatus, type Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { OPEN_ACCOUNT } from '../common/people/open-account';

const { CANCELLED, COMPLETED, CONFIRMED, NO_SHOW, REQUESTED } = AppointmentStatus;

/** Whom a family may meet: anybody who works at the school today, and reads who is coming. */
export const WORKS_HERE = {
  role: { in: [UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF] },
  ...OPEN_ACCOUNT,
} satisfies Prisma.UserWhereInput;

/** A teacher keeps their own agenda; the direction and the office keep everybody's. */
export const keepsEveryAgenda = ({ role }: AuthenticatedUser): boolean => role !== UserRole.TEACHER;

/** The slots somebody deals with: their own for a teacher, those of the whole school otherwise. */
export function slotsFor(user: AuthenticatedUser): Prisma.AppointmentSlotWhereInput {
  return {
    tenantId: user.tenantId!,
    ...(!keepsEveryAgenda(user) && { staffUserId: user.id }),
  };
}

/**
 * A slot holds one appointment. A cancelled one stays on it, for the family to
 * see, until another family books the slot.
 */
export const FREE: Prisma.AppointmentSlotWhereInput = {
  isBooked: false,
  OR: [{ appointment: null }, { appointment: { status: CANCELLED } }],
};

/** Closed after its appointment was cancelled: kept for the family, out of the agenda. */
export const TAKEN_BACK: Prisma.AppointmentSlotWhereInput = {
  isBooked: true,
  appointment: { status: CANCELLED },
};

/** What an appointment may become, and from what. Cancelled or over, it stays so. */
export const REACHED_FROM: Record<AppointmentStatus, AppointmentStatus[]> = {
  [REQUESTED]: [],
  [CONFIRMED]: [REQUESTED],
  [CANCELLED]: [REQUESTED, CONFIRMED],
  [COMPLETED]: [REQUESTED, CONFIRMED],
  [NO_SHOW]: [REQUESTED, CONFIRMED],
};

/** The phone app shows these words as they are. */
export const REFUSALS = {
  staffNotFound: {
    code: 'APPOINTMENT_STAFF_NOT_FOUND',
    message: "Cette personne ne fait pas partie de l'équipe, ou son compte est fermé.",
  },
  slotNotYours: {
    code: 'SLOT_NOT_YOURS',
    message: 'Vous ne pouvez ouvrir que vos propres créneaux.',
  },
  endBeforeStart: {
    code: 'INVALID_TIME_RANGE',
    message: "L'heure de fin doit être après l'heure de début.",
  },
  slotInPast: {
    code: 'SLOT_IN_PAST',
    message: 'Ce créneau est déjà passé. Choisissez-en un autre.',
  },
  slotOverlap: {
    code: 'SLOT_OVERLAP',
    message: 'Cette personne a déjà un créneau à cette heure-là.',
  },
  slotNotFound: { code: 'SLOT_NOT_FOUND', message: "Ce créneau n'existe plus." },
  slotBooked: {
    code: 'SLOT_BOOKED',
    message: "Ce créneau est réservé : annulez d'abord le rendez-vous.",
  },
  slotNotAvailable: {
    code: 'SLOT_NOT_AVAILABLE',
    message: "Ce créneau n'est plus libre. Choisissez-en un autre.",
  },
  typeNotFound: {
    code: 'APPOINTMENT_TYPE_NOT_FOUND',
    message: "Ce motif de rendez-vous n'est plus proposé. Choisissez-en un autre.",
  },
  notYourChild: {
    code: 'NOT_YOUR_CHILD',
    message: "Cet élève n'est pas rattaché à votre compte.",
  },
  appointmentNotFound: {
    code: 'APPOINTMENT_NOT_FOUND',
    message: "Ce rendez-vous n'existe plus.",
  },
  appointmentPast: {
    code: 'APPOINTMENT_PAST',
    message: 'Ce rendez-vous est passé : il ne peut plus être annulé.',
  },
  appointmentClosed: {
    code: 'APPOINTMENT_CLOSED',
    message: 'Ce rendez-vous est déjà terminé ou annulé. Actualisez la page.',
  },
} as const;
