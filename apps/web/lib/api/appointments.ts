'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { apiDelete, apiGet, apiPatch, apiPost } from './http';
import { pagePath, type PageRequest } from './list-page';
import { formatDay, type SchoolClock } from './school-clock';

/** Appointments between the families and the people of the school. */
const BASE = '/api/appointments';

/** First part of the query keys of this file. */
export const APPOINTMENTS = 'appointments';

export type AppointmentStatus = 'REQUESTED' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type Period = 'upcoming' | 'past';

export interface AppointmentType {
  id: string;
  name: string;
  durationMin: number;
}

/** Somebody that families may meet. */
export interface AppointmentHost {
  id: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

export interface AppointmentSlot {
  id: string;
  staffUserId: string;
  /** Like every name here, null once the account does not exist any more. */
  staffName: string | null;
  staffRole: UserRole | null;
  startsAt: string;
  endsAt: string;
  isBooked: boolean;
}

export interface Appointment {
  id: string;
  status: AppointmentStatus;
  slotId: string;
  slot: AppointmentSlot;
  typeId: string;
  typeName: string | null;
  parentUserId: string;
  parentName: string | null;
  studentId: string | null;
  studentName: string | null;
  /** Null for those it is not written to. */
  note: string | null;
  createdAt: string;
}

export interface SlotInput {
  staffUserId: string;
  startsAt: string;
  endsAt: string;
}

export interface BookingInput {
  slotId: string;
  typeId: string;
  studentId?: string;
  note?: string;
}

/** Those of the agendas that the person signed in keeps: the next one first. */
export function listAgenda(
  token: string,
  period: Period,
  request: PageRequest,
): Promise<{ items: Appointment[]; total: number }> {
  return apiGet(pagePath(period === 'past' ? `${BASE}/past` : BASE, request), token);
}

export function deleteSlot(token: string, id: string): Promise<void> {
  return apiDelete(`${BASE}/slots/${id}`, token);
}

export function setAppointmentStatus(
  token: string,
  { id, status }: { id: string; status: AppointmentStatus },
): Promise<Appointment> {
  return apiPatch(`${BASE}/${id}`, token, { status });
}

/** By the parent who asked for it. */
export function cancelOwnAppointment(token: string, id: string): Promise<Appointment> {
  return apiPost(`${BASE}/${id}/cancel`, token);
}

export const useAppointmentTypes = () =>
  useResource<AppointmentType[]>([APPOINTMENTS, 'types'], (token) =>
    apiGet(`${BASE}/types`, token),
  );

/** For whom the person signed in may open a slot. */
export const useAppointmentHosts = (options?: { enabled?: boolean }) =>
  useResource<AppointmentHost[]>(
    [APPOINTMENTS, 'staff'],
    (token) => apiGet(`${BASE}/staff`, token),
    options,
  );

/** The slots that can still be booked, the next one first. */
export const useFreeSlots = () =>
  useResource<AppointmentSlot[]>([APPOINTMENTS, 'slots'], (token) =>
    apiGet(`${BASE}/slots`, token),
  );

/** Those of a parent: the next one first, then the past ones from the latest. */
export const useMyAppointments = () =>
  useResource<Appointment[]>([APPOINTMENTS, 'mine'], (token) => apiGet(`${BASE}/mine`, token));

/** Done or refused, everything is read again: a refusal often means that it had changed. */
function useAppointmentChange<Input, Answer>(
  change: (token: string, input: Input) => Promise<Answer>,
) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => change(requireToken(accessToken), input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [APPOINTMENTS] });
    },
  });
}

export const useCreateType = () =>
  useAppointmentChange(
    (token, input: Omit<AppointmentType, 'id'>): Promise<AppointmentType> =>
      apiPost(`${BASE}/types`, token, input),
  );

export const useCreateSlot = () =>
  useAppointmentChange(
    (token, input: SlotInput): Promise<AppointmentSlot> => apiPost(`${BASE}/slots`, token, input),
  );

export const useBookAppointment = () =>
  useAppointmentChange(
    (token, input: BookingInput): Promise<Appointment> => apiPost(BASE, token, input),
  );

export const useSetAppointmentStatus = () => useAppointmentChange(setAppointmentStatus);

const LONG_DAY = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } as const;

/** When a slot is, by the clock of the school. */
export function slotTime(
  { startsAt, endsAt }: Pick<AppointmentSlot, 'startsAt' | 'endsAt'>,
  clock: SchoolClock,
): { day: string; hours: string } {
  const [day, start] = clock.toField(startsAt).split('T');
  const [, end] = clock.toField(endsAt).split('T');
  return { day: formatDay(day, LONG_DAY), hours: `${start} – ${end}` };
}

/** Whether its time has come. */
export function hasStarted({ startsAt }: Pick<AppointmentSlot, 'startsAt'>): boolean {
  return Date.parse(startsAt) <= Date.now();
}

/** Whether somebody still expects somebody. */
export function isOpen({ status }: Pick<Appointment, 'status'>): boolean {
  return status === 'REQUESTED' || status === 'CONFIRMED';
}
