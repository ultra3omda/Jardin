import { describe, expect, it } from 'vitest';

import { requestLog } from './request-log';

const REQUEST = {
  id: 'req-1',
  method: 'GET',
  url: '/api/students?search=Yassine%20Trabelsi&page=2',
  query: { search: 'Yassine Trabelsi', page: '2' },
  params: { 0: 'students' },
  headers: { 'user-agent': 'test' },
  remoteAddress: '10.0.0.1',
  remotePort: 443,
};

describe('requestLog', () => {
  it('keeps what a request was, without what was searched for', () => {
    const line = requestLog(REQUEST);

    expect(line).toMatchObject({ id: 'req-1', method: 'GET', url: '/api/students' });
    expect(JSON.stringify(line)).not.toMatch(/yassine|trabelsi/i);
  });

  it('keeps the names of the filters, which tell how a list was asked for', () => {
    expect(requestLog(REQUEST).query).toEqual(['search', 'page']);
  });

  it('copes with a request without filters', () => {
    expect(requestLog({ ...REQUEST, url: '/health', query: undefined })).toMatchObject({
      url: '/health',
      query: [],
    });
  });
});
