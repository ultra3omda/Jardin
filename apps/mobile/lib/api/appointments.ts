import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isoDateIn } from '@ecole-saas/shared';
import type { UserRole } from '@/lib/auth/types';
import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';
import { clockTimeIn, formatLongDay } from './school-day';
import { usePagedList, type PagedList } from './use-paged-list';

/** Appointments between the families and the people of the school. */
const PATH = '/api/appointments';

/** Booking and cancelling change the agenda and the free times alike. */
export const APPOINTMENTS_KEY = ['appointments'] as const;

export type AppointmentStatus = 'REQUESTED' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type Period = 'upcoming' | 'past';

/** A reason to meet, as the school lists them. */
export interface AppointmentType {
  id: string;
  name: string;
  durationMin: number;
}

export interface AppointmentSlot {
  id: string;
  staffUserId: string;
  /** Like every name here, null once the account does not exist any more. */
  staffName: string | null;
  staffRole: UserRole | null;
  startsAt: string;
  endsAt: string;
}

export interface Appointment {
  id: string;
  status: AppointmentStatus;
  slot: AppointmentSlot;
  typeName: string | null;
  parentName: string | null;
  studentName: string | null;
  /** Null for those it is not written to. */
  note: string | null;
}

export interface BookingInput {
  slotId: string;
  typeId: string;
  studentId?: string;
  note?: string;
}

export function bookAppointment(input: BookingInput): Promise<Appointment> {
  return fetchApi<Appointment>(PATH, { method: 'POST', body: JSON.stringify(input) });
}

/** By the parent who asked for it. */
export function cancelOwnAppointment(id: string): Promise<Appointment> {
  return fetchApi<Appointment>(`${PATH}/${id}/cancel`, { method: 'POST' });
}

/** By the team. */
export function setAppointmentStatus(id: string, status: AppointmentStatus): Promise<Appointment> {
  return fetchApi<Appointment>(`${PATH}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

/** The agendas that the person signed in keeps: the next one first, or the past from the latest. */
export function useAgenda(period: Period): PagedList<Appointment> {
  return usePagedList<Appointment>(
    [...APPOINTMENTS_KEY, 'agenda', period],
    period === 'past' ? `${PATH}/past` : PATH,
  );
}

function useAppointmentData<T>(name: string) {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, name],
    queryFn: () => fetchApi<T>(`${PATH}/${name}`),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

export const useAppointmentTypes = () => useAppointmentData<AppointmentType[]>('types');

/** The times that can still be booked, the next one first. */
export const useFreeSlots = () => useAppointmentData<AppointmentSlot[]>('slots');

/** Those of a parent: the next one first, then the past ones from the latest. */
export const useMyAppointments = () => useAppointmentData<Appointment[]>('mine');

/** Done or refused, everything is read again: a refusal often means that it had changed. */
export function useAppointmentChange<Input>(change: (input: Input) => Promise<Appointment>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY }),
  });
}

/** When a slot is, by the clock of the school. */
export function slotTime(
  { startsAt, endsAt }: Pick<AppointmentSlot, 'startsAt' | 'endsAt'>,
  timeZone: string,
): { day: string; hours: string } {
  const start = new Date(startsAt);
  const hours = [start, new Date(endsAt)].map((at) => clockTimeIn(timeZone, at)).join(' – ');
  return { day: formatLongDay(isoDateIn(timeZone, start)), hours };
}

/** Whether its time has come. */
export function hasStarted({ startsAt }: Pick<AppointmentSlot, 'startsAt'>): boolean {
  return Date.parse(startsAt) <= Date.now();
}

/** Whether its time has passed. */
export function isOver({ endsAt }: Pick<AppointmentSlot, 'endsAt'>): boolean {
  return Date.parse(endsAt) <= Date.now();
}

/** Whether somebody still expects somebody. */
export function isOpen({ status }: Pick<Appointment, 'status'>): boolean {
  return status === 'REQUESTED' || status === 'CONFIRMED';
}
