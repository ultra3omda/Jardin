import { adminRequest } from './admin-client';

export const DEMO_STATUSES = ['NEW', 'CONTACTED', 'SCHEDULED', 'DONE', 'DECLINED'] as const;
export type DemoStatus = (typeof DEMO_STATUSES)[number];

/** A request made on the public site, as `DemoRequestRecord` of the API gives it. */
export interface DemoRequestAdmin {
  requestId: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  phone: string | null;
  schoolName: string;
  /** The range picked in the form (`50-200`); a plain number for the oldest requests. */
  studentsCount: string | null;
  message: string | null;
  /** Language of the page the request was written on. */
  locale: string | null;
  receivedAt: string;
  status: DemoStatus;
  note: string | null;
  statusUpdatedAt: string | null;
}

export function listDemoRequests(token: string): Promise<DemoRequestAdmin[]> {
  return adminRequest<DemoRequestAdmin[]>('/demo-requests', token);
}

export function updateDemoStatus(
  token: string,
  requestId: string,
  payload: { status: DemoStatus; note?: string },
): Promise<DemoRequestAdmin> {
  return adminRequest<DemoRequestAdmin>(
    `/demo-requests/${encodeURIComponent(requestId)}/status`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}
