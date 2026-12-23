/** The appointments of one school: what its team offers and what its families book. */
import { formatDateTimeIn, isoDateIn } from '@ecole-saas/shared';
import type { Response } from 'supertest';

import type { Account, SchoolHarness } from './school-harness';

const DAY_MS = 86_400_000;
const ZONE = 'Africa/Tunis';
export const REASON = 'Point sur la scolarité';

const inAWeek = isoDateIn(ZONE, new Date(Date.now() + 7 * DAY_MS));

/** That time on a day of next week, by the clock of the school. */
export const at = (time: string): string => `${inAWeek}T${time}:00+01:00`;

/** The same, as it is written to somebody who reads French. */
export const spokenAt = (time: string): string =>
  formatDateTimeIn(ZONE, new Date(at(time)), 'fr', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

export class AppointmentDesk {
  private constructor(
    private readonly harness: SchoolHarness,
    readonly typeId: string,
  ) {}

  static async open(harness: SchoolHarness, direction: Account): Promise<AppointmentDesk> {
    const { body } = await harness
      .as(direction)
      .post('/api/appointments/types')
      .send({ name: REASON, durationMin: 20 })
      .expect(201);
    return new AppointmentDesk(harness, body.id);
  }

  /** A slot of `host`, opened by themselves unless the spec says who does it. */
  openSlot(
    host: Account,
    [from, to]: [string, string] = ['09:00', '09:20'],
    by: Account = host,
  ): Promise<Response> {
    return this.harness
      .as(by)
      .post('/api/appointments/slots')
      .send({ staffUserId: host.user.id, startsAt: at(from), endsAt: at(to) })
      .then();
  }

  async slotOf(host: Account, time?: [string, string]): Promise<string> {
    const { status, body } = await this.openSlot(host, time);
    if (status !== 201) throw new Error(`Slot refused: ${JSON.stringify(body)}`);
    return body.id;
  }

  book(parent: Account, slotId: string, more: object = {}): Promise<Response> {
    return this.harness
      .as(parent)
      .post('/api/appointments')
      .send({ slotId, typeId: this.typeId, ...more })
      .then();
  }

  async booked(parent: Account, slotId: string, more?: object): Promise<string> {
    const { status, body } = await this.book(parent, slotId, more);
    if (status !== 201) throw new Error(`Booking refused: ${JSON.stringify(body)}`);
    return body.id;
  }

  setStatus(by: Account, id: string, status: string): Promise<Response> {
    return this.harness.as(by).patch(`/api/appointments/${id}`).send({ status }).then();
  }

  cancelOwn(parent: Account, id: string): Promise<Response> {
    return this.harness.as(parent).post(`/api/appointments/${id}/cancel`).then();
  }

  /** The slots a person is shown, by id. */
  async freeSlots(reader: Account): Promise<string[]> {
    const { body } = await this.harness.as(reader).get('/api/appointments/slots').expect(200);
    return body.map(({ id }: { id: string }) => id);
  }

  /** As if the time of this slot had come and gone. */
  async letPass(slotId: string): Promise<void> {
    await this.harness.prisma.appointmentSlot.update({
      where: { id: slotId },
      data: {
        startsAt: new Date(Date.now() - DAY_MS),
        endsAt: new Date(Date.now() - DAY_MS + 1_200_000),
      },
    });
  }
}
