/** The school buses, their stops, and the children who take them. */
import type { TransportDirection } from '@prisma/client';

import { pupilNamed, type DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';
import { phoneNumber } from './people';

export interface RoutePlan {
  key: string;
  name: string;
  driverName: string;
  departureTime: string;
  returnTime: string;
  capacity: number;
  stops: { name: string; pickupTime: string }[];
  /** Who gets on where: the position of the stop, by child. */
  riders: Record<string, number>;
  /** Children who only take it one way. */
  oneWay?: Record<string, TransportDirection>;
}

const FIRST_DRIVER_LINE = 90;

export function transportRows(school: DemoSchool, routes: RoutePlan[]): SchoolRows {
  const stopId = ({ key }: RoutePlan, order: number): string => school.rowId('stop', key, order);
  return {
    BusRoute: routes.map(({ key, stops: _, riders: __, oneWay: ___, ...facts }, i) => ({
      id: school.rowId('bus', key),
      ...facts,
      driverPhone: phoneNumber(FIRST_DRIVER_LINE + i),
      // No plate begins with 000: this bus is nobody's.
      vehiclePlate: `000 TU 000${i + 1}`,
    })),
    BusStop: routes.flatMap((route) =>
      route.stops.map((stop, order) => ({
        id: stopId(route, order),
        routeId: school.rowId('bus', route.key),
        order,
        ...stop,
      })),
    ),
    TransportAssignment: routes.flatMap((route) =>
      Object.entries(route.riders).map(([name, order]) => {
        const { id, key } = pupilNamed(school, name);
        return {
          id: school.rowId('seat', route.key, key),
          studentId: id,
          routeId: school.rowId('bus', route.key),
          stopId: stopId(route, order),
          direction: route.oneWay?.[name] ?? 'BOTH',
        };
      }),
    ),
  };
}
