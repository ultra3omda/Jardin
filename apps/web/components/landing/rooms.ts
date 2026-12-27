import type { ModuleName } from './modules';

/** From the left and from the top of the picture, in hundredths of its size. */
type Place = readonly [left: number, top: number];

export interface Room {
  /** What Klasso looks after there. */
  module: ModuleName;
  /** Its mark on the wide picture (`ecole-coupe`), where it hides no face. */
  wide: Place;
  /** The same on the upright picture of a phone (`ecole-coupe-haut`). */
  tall: Place;
}

/** The rooms of the school at the top of the page, in the order in which they are read. */
export const ROOMS: readonly [Room, ...Room[]] = [
  { module: 'attendance', wide: [49, 22.6], tall: [41.5, 19.3] },
  { module: 'finance', wide: [75.4, 22.6], tall: [64.5, 20] },
  { module: 'journal', wide: [20.6, 52.4], tall: [42.8, 44.2] },
  { module: 'parents', wide: [47.6, 53.4], tall: [35.1, 67] },
  { module: 'health', wide: [66.4, 53.4], tall: [80, 71] },
  { module: 'canteen', wide: [84.5, 52.4], tall: [62, 43.6] },
  { module: 'transport', wide: [89.4, 73.6], tall: [90, 84] },
];

/** Half the height of a mark, in hundredths of the picture. */
const HALF_MARK = 5;

/**
 * The room that was touched, from the place of the finger on the picture: marks hang at the top
 * of their rooms, so it is the nearest one among those above.
 */
export function roomAt([left, top]: Place, drawing: 'wide' | 'tall', ratio: number): number {
  const distances = ROOMS.map((room) => {
    const [markLeft, markTop] = room[drawing];
    const isAbove = markTop <= top + HALF_MARK;
    return isAbove ? Math.hypot((left - markLeft) * ratio, top - markTop) : Infinity;
  });
  const nearest = Math.min(...distances);
  return nearest === Infinity ? 0 : distances.indexOf(nearest);
}
