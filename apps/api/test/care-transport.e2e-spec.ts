/**
 * Bus lines: the number of pupils of a line is the number of children who ride
 * it, and a line that is removed no longer carries anybody.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { StudentStatus } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import {
  closeCareSchools,
  createPupil,
  openCareSchool,
  type CareSchool,
} from './support/care-school';

describe('Bus lines and their pupils (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-transport');
    school = await openCareSchool(harness);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  const openLine = async (name: string): Promise<string> => {
    const res = await school.staff
      .post('/bus-routes', { name, departureTime: '07:15' })
      .expect(201);
    return res.body.id;
  };

  const seat = async (studentId: string, routeId: string, direction = 'BOTH'): Promise<string> => {
    const res = await school.staff
      .post('/transport-assignments', { studentId, routeId, direction })
      .expect(201);
    return res.body.id;
  };

  /** The number shown on the card of the line, in the list and on its own. */
  const pupilsOn = async (routeId: string): Promise<number[]> => {
    const list = await school.staff.get('/bus-routes').expect(200);
    const line = await school.staff.get(`/bus-routes/${routeId}`).expect(200);
    const listed = list.body.items.find((route: { id: string }) => route.id === routeId);
    return [listed.assignmentCount, line.body.assignmentCount];
  };

  it('counts the children who ride the line, not the entries', async () => {
    const { tenantId, child, classmate } = school;
    const line = await openLine('Ligne 1');
    const removed = await createPupil(harness, tenantId);
    const graduated = await createPupil(harness, tenantId);
    await seat(child.id, line, 'MORNING');
    await seat(child.id, line, 'EVENING');
    await seat(removed.id, line);
    await seat(graduated.id, line);
    const given = await seat(classmate.id, line);
    expect(await pupilsOn(line)).toEqual([4, 4]);

    await harness.prisma.student.update({
      where: { id: removed.id },
      data: { deletedAt: new Date() },
    });
    await harness.prisma.student.update({
      where: { id: graduated.id },
      data: { status: StudentStatus.ALUMNI },
    });
    expect(await pupilsOn(line)).toEqual([2, 2]);

    await school.staff.delete(`/transport-assignments/${given}`).expect(204);
    expect(await pupilsOn(line)).toEqual([1, 1]);
  });

  it('keeps for the school the number of its drivers', async () => {
    const driver = { driverName: 'Nabil Gharbi', driverPhone: '+216 20 000 003' };
    const { body } = await school.staff
      .post('/bus-routes', { name: 'Ligne 2', departureTime: '07:15', ...driver })
      .expect(201);

    const asRead = async (by: 'staff' | 'parent') => {
      const { items } = (await school[by].get('/bus-routes').expect(200)).body;
      const listed = items.find(({ id }: { id: string }) => id === body.id);
      return [listed, (await school[by].get(`/bus-routes/${body.id}`).expect(200)).body];
    };

    for (const line of await asRead('staff')) expect(line).toMatchObject(driver);
    for (const line of await asRead('parent')) {
      expect(line.driverName).toBe(driver.driverName);
      expect(line).not.toHaveProperty('driverPhone');
    }
  });

  it('frees the pupils of a line that is removed', async () => {
    const { staff, parent, child, classmate } = school;
    const kept = await openLine('Ligne 2');
    const line = await openLine('Ligne 3');
    const keptSeat = await seat(classmate.id, kept);
    const lostSeat = await seat(child.id, line);
    const given = await staff.get(`/transport-assignments/${lostSeat}`).expect(200);
    expect(given.body.routeName).toBe('Ligne 3');

    await staff.delete(`/bus-routes/${line}`).expect(204);

    const ofParent = await parent.get(`/transport-assignments?routeId=${line}`).expect(200);
    const ofSchool = await staff.get('/transport-assignments').expect(200);
    const ids = ofSchool.body.items.map((item: { id: string }) => item.id);
    expect(ofParent.body).toMatchObject({ items: [], total: 0 });
    expect(ids).toContain(keptSeat);
    expect(ids).not.toContain(lostSeat);
    await staff.get(`/transport-assignments/${lostSeat}`).expect(404);
    await staff.patch(`/transport-assignments/${lostSeat}`, { direction: 'MORNING' }).expect(404);
    const row = await harness.prisma.transportAssignment.findFirstOrThrow({
      where: { id: lostSeat },
    });
    expect(row.deletedAt).not.toBeNull();
  });

  it('hides a seat left on a line removed before', async () => {
    const { staff, child, tenantId } = school;
    const line = await openLine('Ancienne ligne');
    const orphan = await seat(child.id, line);
    await harness.prisma.busRoute.updateMany({
      where: { id: line, tenantId },
      data: { deletedAt: new Date() },
    });

    const listed = await staff.get(`/transport-assignments?routeId=${line}`).expect(200);

    expect(listed.body).toMatchObject({ items: [], total: 0 });
    await staff.get(`/transport-assignments/${orphan}`).expect(404);
  });
});
