import { afterEach, describe, expect, it } from 'vitest';

import { ApiError } from '../api-error';
import {
  archiveStudentOwing,
  deleteFeeType,
  listFeeAssignments,
  listUnpaid,
  refusalDetail,
  takeFeeBack,
} from '../fees';
import { closeSchool, signIn } from './fake-school-api';
import { fakeSchoolRoutes, refuseWith } from './fake-school-routes';

afterEach(closeSchool);

const asked = (sent: ReturnType<typeof fakeSchoolRoutes>) =>
  sent.map(({ method, path, query }) => `${method} ${path}${query.size ? `?${query}` : ''}`);

describe('the requests about fees', () => {
  it('leave out the filters that are not set', async () => {
    signIn('SCHOOL_ADMIN');
    const sent = fakeSchoolRoutes({
      'GET /api/billing/fee-assignments': () => ({ items: [], total: 0 }),
      'GET /api/billing/unpaid': () => [],
    });

    await listFeeAssignments('t', { page: 2, pageSize: 25, classId: '', feeTypeId: 'f1' });
    await listFeeAssignments('t', { page: 1, pageSize: 25, search: 'lina', takenBack: true });
    await listUnpaid('t', { when: 'late', schoolYear: '2026-2027' });

    expect(asked(sent)).toEqual([
      'GET /api/billing/fee-assignments?page=2&pageSize=25&feeTypeId=f1',
      'GET /api/billing/fee-assignments?page=1&pageSize=25&search=lina&cancelled=true',
      'GET /api/billing/unpaid?when=late&schoolYear=2026-2027',
    ]);
  });

  it('take a fee back from its pupils only when this was chosen', async () => {
    const sent = fakeSchoolRoutes({ 'DELETE /api/billing/fee-types/f1': () => null });

    await deleteFeeType('t', 'f1');
    await deleteFeeType('t', 'f1', { takenBack: true });

    expect(asked(sent)).toEqual([
      'DELETE /api/billing/fee-types/f1',
      'DELETE /api/billing/fee-types/f1?assignments=cancel',
    ]);
  });

  it('cancel the invoices of a fee before they take it back', async () => {
    const sent = fakeSchoolRoutes({
      'DELETE /api/billing/invoices/i1': () => null,
      'DELETE /api/billing/invoices/i2': () => null,
      'POST /api/billing/fee-assignments/a1/cancel': () => null,
    });

    await takeFeeBack('t', { id: 'a1', invoiceIds: ['i1', 'i2'] });

    expect(asked(sent)).toEqual([
      'DELETE /api/billing/invoices/i1',
      'DELETE /api/billing/invoices/i2',
      'POST /api/billing/fee-assignments/a1/cancel',
    ]);
  });

  it('leave the fee as it is when its invoice cannot be cancelled', async () => {
    const sent = fakeSchoolRoutes({
      'DELETE /api/billing/invoices/i1': () => refuseWith(409, 'INVOICE_HAS_PAYMENTS'),
      'POST /api/billing/fee-assignments/a1/cancel': () => null,
    });

    await expect(takeFeeBack('t', { id: 'a1', invoiceIds: ['i1'] })).rejects.toMatchObject({
      code: 'INVOICE_HAS_PAYMENTS',
    });

    expect(asked(sent)).toEqual(['DELETE /api/billing/invoices/i1']);
  });

  it('say what becomes of the debt of a pupil who leaves', async () => {
    const sent = fakeSchoolRoutes({ 'DELETE /api/students/s1': () => null });

    await archiveStudentOwing('t', { id: 's1', openBalance: 'cancel' });

    expect(asked(sent)).toEqual(['DELETE /api/students/s1?openBalance=cancel']);
  });
});

describe('what a refusal adds to its code', () => {
  const refusal = new ApiError(409, '…', 'FEE_TYPE_ASSIGNED', { assignedCount: 12 });

  it('is read from this refusal only', () => {
    expect(refusalDetail(refusal, 'FEE_TYPE_ASSIGNED')).toEqual({ assignedCount: 12 });
    expect(refusalDetail(refusal, 'FEE_TYPE_INVOICED')).toBeNull();
    expect(refusalDetail(new Error('…'), 'FEE_TYPE_ASSIGNED')).toBeNull();
  });
});
