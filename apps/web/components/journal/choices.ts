import type { ChildMood } from '@/lib/api/journal';

/** The words of the journal, the same in the form, in the grid of a class and on the cards. */

export const MOODS: Record<ChildMood, { emoji: string; label: string; tone: string }> = {
  HAPPY: { emoji: '😄', label: 'Heureux', tone: 'bg-green-100 text-green-800' },
  CALM: { emoji: '🙂', label: 'Calme', tone: 'bg-blue-100 text-blue-800' },
  TIRED: { emoji: '😴', label: 'Fatigué', tone: 'bg-slate-100 text-slate-700' },
  UPSET: { emoji: '😔', label: 'Contrarié', tone: 'bg-orange-100 text-orange-800' },
  SICK: { emoji: '🤒', label: 'Malade', tone: 'bg-red-100 text-red-800' },
};

/** The usual answers. A meal and a nap are free texts: anything else can be written too. */
export const MEALS = ['Tout mangé', 'La moitié', 'Un peu', "N'a pas mangé"];
export const NAPS = ["N'a pas dormi", '30 min', '1 h', '1 h 30', '2 h', 'Plus de 2 h'];
