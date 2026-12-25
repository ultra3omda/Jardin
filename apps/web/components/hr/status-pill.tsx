import { cn } from '@/lib/utils';

const TONES = {
  good: 'bg-green-100 text-green-800',
  waiting: 'bg-yellow-100 text-yellow-800',
  bad: 'bg-red-100 text-red-800',
  neutral: 'bg-slate-100 text-slate-700',
};
export type Tone = keyof typeof TONES;

/** `tone` is missing for a status newer than this page. */
export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        TONES[tone],
      )}
    >
      {label}
    </span>
  );
}
