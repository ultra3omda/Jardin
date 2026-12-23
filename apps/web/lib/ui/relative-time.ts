const MINUTE_S = 60;
const HOUR_S = 60 * MINUTE_S;
const DAY_S = 24 * HOUR_S;

/** « il y a 5 min », for a moment of the past. The clock of a computer is never quite right. */
export function relativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.floor((now - new Date(iso).getTime()) / 1000);
  if (seconds < MINUTE_S) return "à l'instant";
  if (seconds < HOUR_S) return `il y a ${Math.floor(seconds / MINUTE_S)} min`;
  if (seconds < DAY_S) return `il y a ${Math.floor(seconds / HOUR_S)} h`;
  return `il y a ${Math.floor(seconds / DAY_S)} j`;
}
