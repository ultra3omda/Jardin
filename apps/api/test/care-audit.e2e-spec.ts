/**
 * Who wrote, changed or removed what is known of a child's health, and of the
 * incidents and visitors of the school. The audit log names the pupil and the
 * fields; what was written in them never leaves the module.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

const VISITED_AT = '2027-01-08T09:00:00.000Z';

/** Every text typed below starts with it: none may be found in the audit log. */
const SECRET = 'Confidentiel';

describe('Trace of the care modules (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-audit');
    school = await openCareSchool(harness);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  const trailOf = async (entity: string) =>
    harness.prisma.auditLog.findMany({
      where: { tenantId: school.tenantId, action: { startsWith: `${entity}.` } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { action: true, resource: true, userId: true, metadata: true },
    });

  describe('health of a pupil', () => {
    /** Content typed by the staff, then its change by the direction. */
    const ENTITIES: Array<{
      entity: string;
      path: string;
      content: Record<string, unknown>;
      change: Record<string, unknown>;
      /** Whose name the entry carries once somebody else has edited it. */
      signedBy: 'last editor' | 'first author' | 'nobody';
    }> = [
      {
        entity: 'health_record',
        path: '/health-records',
        content: { allergies: `${SECRET} arachide`, bloodType: 'O+' },
        change: { allergies: `${SECRET} aucune`, bloodType: 'O+', notes: `${SECRET} note` },
        signedBy: 'last editor',
      },
      {
        entity: 'infirmary_visit',
        path: '/infirmary-visits',
        content: { visitedAt: VISITED_AT, reason: `${SECRET} fièvre`, temperature: 39.5 },
        change: { visitedAt: VISITED_AT, reason: `${SECRET} fièvre`, temperature: 37.5 },
        signedBy: 'first author',
      },
      {
        entity: 'vaccination',
        path: '/vaccinations',
        content: { vaccineName: `${SECRET} BCG`, administeredAt: '2026-10-01' },
        change: { administeredAt: '2026-10-02', nextDueAt: '2027-10-02' },
        signedBy: 'first author',
      },
      {
        entity: 'meal_plan',
        path: '/meal-plans',
        content: { regime: 'VEGETARIAN', allergies: `${SECRET} gluten` },
        change: { regime: 'VEGETARIAN', allergies: '', active: false },
        signedBy: 'nobody',
      },
    ];

    const FIELDS: Record<string, { created: string[]; updated: string[] }> = {
      health_record: { created: ['allergies', 'bloodType'], updated: ['allergies', 'notes'] },
      infirmary_visit: {
        created: ['outcome', 'reason', 'temperature', 'visitedAt'],
        updated: ['temperature'],
      },
      vaccination: {
        created: ['administeredAt', 'vaccineName'],
        updated: ['administeredAt', 'nextDueAt'],
      },
      meal_plan: { created: ['active', 'allergies', 'regime'], updated: ['active', 'allergies'] },
    };

    it.each(ENTITIES)(
      '$entity: tells who created, changed and removed it, for which pupil',
      async ({ entity, path, content, change, signedBy }) => {
        const { staff, direction, child } = school;
        const studentId = child.id;
        const { body } = await staff.post(path, { studentId, ...content }).expect(201);
        await direction.patch(`${path}/${body.id}`, change).expect(200);
        await direction.delete(`${path}/${body.id}`).expect(204);

        const trail = await trailOf(entity);

        const about = { recordId: body.id, studentId };
        const signature = (author: { id: string }) =>
          signedBy === 'nobody' ? {} : { previousAuthorId: author.id };
        const sorted = trail.map(({ metadata, ...row }) => {
          const { fields, ...rest } = metadata as { fields?: string[] };
          return { ...row, metadata: fields ? { ...rest, fields: [...fields].sort() } : rest };
        });
        expect(sorted).toEqual([
          {
            action: `${entity}.created`,
            resource: entity,
            userId: staff.id,
            metadata: { ...about, fields: FIELDS[entity]!.created },
          },
          {
            action: `${entity}.updated`,
            resource: entity,
            userId: direction.id,
            metadata: { ...about, ...signature(staff), fields: FIELDS[entity]!.updated },
          },
          {
            action: `${entity}.deleted`,
            resource: entity,
            userId: direction.id,
            metadata: { ...about, ...signature(signedBy === 'last editor' ? direction : staff) },
          },
        ]);
        expect(JSON.stringify(trail)).not.toMatch(new RegExp(`${SECRET}|39\\.5|37\\.5|O\\+`));
      },
    );

    it('does not sign a record for somebody who saves it without changing a word', async () => {
      const { staff, direction, classmate } = school;
      const content = { allergies: 'Arachide', notes: '' };
      const { body } = await staff
        .post('/health-records', { studentId: classmate.id, allergies: 'Arachide' })
        .expect(201);
      const before = await trailOf('health_record');

      const saved = await direction.patch(`/health-records/${body.id}`, content).expect(200);

      expect(saved.body.updatedById).toBe(staff.id);
      expect(await trailOf('health_record')).toEqual(before);
    });

    it('keeps nothing of a visit saved unchanged, nor of a refused change', async () => {
      const { staff, classmate } = school;
      const content = { visitedAt: VISITED_AT, reason: 'Chute', outcome: 'RETURNED_TO_CLASS' };
      const { body } = await staff
        .post('/infirmary-visits', { studentId: classmate.id, ...content })
        .expect(201);
      const before = await trailOf('infirmary_visit');

      await staff.patch(`/infirmary-visits/${body.id}`, content).expect(200);
      await staff.patch(`/infirmary-visits/${body.id}`, { visitedAt: 'hier' }).expect(400);
      await staff.delete('/infirmary-visits/unknown').expect(404);

      expect(await trailOf('infirmary_visit')).toEqual(before);
    });

    it('keeps where the request came from', async () => {
      const { staff, classmate } = school;
      const { body } = await staff
        .post('/vaccinations', {
          studentId: classmate.id,
          vaccineName: 'ROR',
          administeredAt: '2026-10-01',
        })
        .set('User-Agent', 'Infirmerie/1.0')
        .expect(201);

      const row = await harness.prisma.auditLog.findFirstOrThrow({
        where: {
          tenantId: school.tenantId,
          action: 'vaccination.created',
          metadata: { path: ['recordId'], equals: body.id },
        },
      });

      expect(row.userAgent).toBe('Infirmerie/1.0');
      expect(row.ip).toBeTruthy();
    });
  });

  /** These keep the name of their first author: the log tells who edited them since. */
  describe('safety of the school', () => {
    it('tells who changed, closed and removed an incident', async () => {
      const { staff, direction } = school;
      const path = '/security-incidents';
      const { body } = await staff
        .post(path, { type: 'THEFT', occurredAt: VISITED_AT, description: `${SECRET} vélo` })
        .expect(201);
      const change = { severity: 'HIGH', description: `${SECRET} trottinette`, type: 'THEFT' };
      await direction.patch(`${path}/${body.id}`, change).expect(200);
      await direction.patch(`${path}/${body.id}`, change).expect(200);
      await direction.post(`${path}/${body.id}/resolve`, { resolutionNote: SECRET }).expect(201);
      await direction.delete(`${path}/${body.id}`).expect(204);

      const trail = await trailOf('security_incident');

      const about = { recordId: body.id, previousAuthorId: staff.id };
      expect(trail).toEqual([
        {
          action: 'security_incident.updated',
          resource: 'security_incident',
          userId: direction.id,
          metadata: {
            ...about,
            fields: ['severity', 'description'],
            values: { severity: { from: 'LOW', to: 'HIGH' } },
          },
        },
        {
          action: 'security_incident.resolved',
          resource: 'security_incident',
          userId: direction.id,
          metadata: about,
        },
        {
          action: 'security_incident.deleted',
          resource: 'security_incident',
          userId: direction.id,
          metadata: about,
        },
      ]);
      expect(JSON.stringify(trail)).not.toContain(SECRET);
    });

    it('tells who changed and removed a visitor, without their name', async () => {
      const { staff, direction } = school;
      const path = '/visitor-logs';
      const { body } = await staff
        .post(path, { visitorName: `${SECRET} Gharbi`, checkInAt: VISITED_AT })
        .expect(201);
      const change = { visitorName: `${SECRET} Mejri`, checkOutAt: '2027-01-08T10:00:00.000Z' };
      await direction.patch(`${path}/${body.id}`, change).expect(200);
      await direction.delete(`${path}/${body.id}`).expect(204);

      const trail = await trailOf('visitor_log');

      expect(trail.map(({ action, userId }) => [action, userId])).toEqual([
        ['visitor_log.updated', direction.id],
        ['visitor_log.deleted', direction.id],
      ]);
      expect(trail[0]!.metadata).toEqual({
        recordId: body.id,
        previousAuthorId: staff.id,
        fields: ['checkOutAt', 'visitorName'],
        values: { checkOutAt: { from: null, to: '2027-01-08T10:00:00.000Z' } },
      });
      expect(JSON.stringify(trail)).not.toContain(SECRET);
    });

    it('tells who changed and removed a drill', async () => {
      const { staff, direction } = school;
      const path = '/safety-drills';
      const { body } = await staff
        .post(path, { type: 'FIRE', conductedAt: VISITED_AT, durationMin: 12 })
        .expect(201);
      const change = { durationMin: 4, notes: SECRET };
      await direction.patch(`${path}/${body.id}`, change).expect(200);
      await direction.delete(`${path}/${body.id}`).expect(204);

      const trail = await trailOf('safety_drill');

      expect(trail.map(({ action, userId }) => [action, userId])).toEqual([
        ['safety_drill.updated', direction.id],
        ['safety_drill.deleted', direction.id],
      ]);
      expect(trail[0]!.metadata).toEqual({
        recordId: body.id,
        previousAuthorId: staff.id,
        fields: ['durationMin', 'notes'],
        values: { durationMin: { from: 12, to: 4 } },
      });
      expect(JSON.stringify(trail)).not.toContain(SECRET);
    });
  });
});
