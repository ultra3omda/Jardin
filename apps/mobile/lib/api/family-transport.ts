import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';
import { PARENT_KEYS, useMyChildren, type MyChild } from './parent';
import {
  useBusRoutes,
  type BusRoute,
  type TransportAssignment,
  type TransportDirection,
} from './transport';

/** The seat of a child on a bus line, which has the hours that the seat does not tell. */
export interface Ride {
  seat: TransportAssignment;
  /** Missing for a moment, when the school has just added the line. */
  line: BusRoute | undefined;
}

/** A child with their rides: none when they do not take the bus. */
export interface ChildRides {
  child: MyChild;
  rides: Ride[];
}

const IN_THE_DAY: TransportDirection[] = ['MORNING', 'BOTH', 'EVENING'];

/**
 * The API gives a parent the seats of their own children only. They are not kept under
 * `TRANSPORT_ASSIGNMENTS_KEY`: those fill a form, and are not read again when displayed.
 */
function useChildrenSeats() {
  return useQuery({
    queryKey: PARENT_KEYS.seats,
    queryFn: () => fetchApi<{ items: TransportAssignment[] }>('/api/transport-assignments'),
  });
}

function ridesOf(child: MyChild, seats: TransportAssignment[], lines: BusRoute[]): Ride[] {
  return seats
    .filter(({ studentId }) => studentId === child.id)
    .sort((a, b) => IN_THE_DAY.indexOf(a.direction) - IN_THE_DAY.indexOf(b.direction))
    .map((seat) => ({ seat, line: lines.find(({ id }) => id === seat.routeId) }));
}

/** How each child of a parent goes to school by bus, and comes back. */
export function useChildrenRides() {
  const children = useMyChildren();
  const seats = useChildrenSeats();
  const lines = useBusRoutes();
  const reads = [children, seats, lines];

  const data: ChildRides[] | undefined =
    children.data && seats.data && lines.data
      ? children.data.map((child) => ({
          child,
          rides: ridesOf(child, seats.data.items, lines.data.items),
        }))
      : undefined;
  return {
    data,
    isPending: reads.some(({ isPending }) => isPending),
    refetch: () => Promise.all(reads.map(({ refetch }) => refetch())),
  };
}
