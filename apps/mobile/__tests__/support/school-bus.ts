import type { MyChild } from '@/lib/api/parent';
import type { BusRoute, TransportAssignment } from '@/lib/api/transport';

const childOf = (id: string, firstName: string, className: string | null): MyChild => ({
  id,
  firstName,
  lastName: 'Ben Salah',
  classId: className,
  className,
  classLevel: null,
  photoUrl: null,
});

export const LINA = childOf('lina', 'Lina', 'CP-A');
export const ADAM = childOf('adam', 'Adam', null);

export const DRIVER_PHONE = '+216 20 000 003';

/** Comes in the morning and goes back in the afternoon; the hour at the station is not written. */
export const NORTH: BusRoute = {
  id: 'north',
  name: 'Ligne Nord',
  driverName: 'Nabil Gharbi',
  driverPhone: DRIVER_PHONE,
  vehiclePlate: '000 TU 0002',
  departureTime: '07:10',
  returnTime: '15:45',
  status: 'ACTIVE',
  stops: [
    { id: 'market', name: 'Place du marché', order: 1, pickupTime: '07:20' },
    { id: 'station', name: 'Gare', order: 2, pickupTime: null },
  ],
  assignmentCount: 12,
  createdAt: '',
  updatedAt: '',
};

/** Runs once a day, when the school closes. */
export const EVENING_LINE: BusRoute = {
  ...NORTH,
  id: 'evening',
  name: 'Ligne du soir',
  departureTime: '16:30',
  returnTime: null,
  stops: [{ id: 'stadium', name: 'Stade', order: 1, pickupTime: '16:50' }],
};

/** Lina gets on at the market, and off there in the afternoon. */
export function seat(data: Partial<TransportAssignment> = {}): TransportAssignment {
  return {
    id: 'seat',
    studentId: 'lina',
    studentName: 'Lina Ben Salah',
    routeId: 'north',
    routeName: 'Ligne Nord',
    stopId: 'market',
    stopName: 'Place du marché',
    direction: 'BOTH',
    createdAt: '',
    ...data,
  };
}

export const EVENING_SEAT = seat({
  id: 'evening-seat',
  routeId: 'evening',
  routeName: 'Ligne du soir',
  stopId: 'stadium',
  stopName: 'Stade',
  direction: 'EVENING',
});
