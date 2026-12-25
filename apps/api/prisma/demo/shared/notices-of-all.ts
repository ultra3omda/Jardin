/** What anybody can be told: a message, an announcement, an appointment. */
import { formatDateTimeIn, ofName } from '@ecole-saas/shared';

import { DEMO_TIME_ZONE } from '../demo-clock';
import { asDate, demoAccounts, type Notice, type NoticeReader, type Told } from './notice';

const ofMessages: NoticeReader = ({ rows, nameOf }) =>
  (rows.Message ?? []).flatMap(({ id, conversationId, senderId, createdAt, readAt }) =>
    (rows.ConversationParticipant ?? [])
      .filter((person) => person.conversationId === conversationId && person.userId !== senderId)
      .map(({ userId }) => ({
        to: userId,
        about: id,
        type: 'MESSAGE' as const,
        title: `Nouveau message ${ofName(nameOf(senderId))}`,
        body: `${nameOf(senderId)} vous a envoyé un nouveau message.`,
        data: { conversationId },
        at: asDate(createdAt),
        readAt: readAt ? asDate(readAt) : null,
      })),
  );

const ofAnnouncements: NoticeReader = ({ rows, school }) =>
  (rows.Announcement ?? []).flatMap(({ id, title, audience, authorId, publishAt }) =>
    demoAccounts(school)
      .filter((reader) => reader.id !== authorId)
      .filter((reader) => audience === 'ALL' || reader.audience === audience)
      .map((reader) => ({
        to: reader.id,
        about: id,
        type: 'ANNOUNCEMENT' as const,
        title: `Annonce : ${title}`,
        body: `Une nouvelle annonce a été publiée : « ${title} ».`,
        data: { announcementId: id },
        at: asDate(publishAt),
      })),
  );

const MOMENT = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
} as const;

function ofAppointments({ rows, school, nameOf }: Told): Notice[] {
  return (rows.Appointment ?? []).flatMap(({ id, slotId, typeId, status, ...appointment }) => {
    const slot = rows.AppointmentSlot?.find((candidate) => candidate.id === slotId);
    const type = rows.AppointmentType?.find((candidate) => candidate.id === typeId);
    const pupil = school.pupils.find((candidate) => candidate.id === appointment.studentId);
    if (!slot || !type || !pupil) return [];

    const moment = formatDateTimeIn(DEMO_TIME_ZONE, asDate(slot.startsAt), 'fr', MOMENT);
    const notice = { type: 'APPOINTMENT' as const, data: { appointmentId: id } };
    const asked = {
      ...notice,
      to: slot.staffUserId,
      about: `${id} asked`,
      title: 'Nouvelle demande de rendez-vous',
      body: `${nameOf(appointment.parentUserId)} demande un rendez-vous au sujet ${ofName(pupil.fullName)} : ${moment}. Motif : ${type.name}.`,
      at: asDate(appointment.createdAt),
    };
    if (status !== 'CONFIRMED') return [asked];
    const confirmed = {
      ...notice,
      to: appointment.parentUserId,
      about: `${id} confirmed`,
      title: 'Rendez-vous confirmé',
      body: `Votre rendez-vous avec ${nameOf(slot.staffUserId)} est confirmé : ${moment}.`,
      at: asDate(appointment.updatedAt),
    };
    return [asked, confirmed];
  });
}

export const NOTICES_OF_ALL: NoticeReader[] = [ofMessages, ofAnnouncements, ofAppointments];
