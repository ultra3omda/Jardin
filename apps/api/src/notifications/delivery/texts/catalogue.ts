import type { NoticeOf, NoticeSubject } from '../notice';

export interface NoticeWords {
  title: string;
  body: string;
  /** On the button that opens it. */
  action: string;
  /**
   * What the subject line of the mail and the push say instead: they show on a
   * locked phone, where a matter of health or discipline has no place, nor a long list.
   */
  discreet?: { title: string; body: string };
}

/** Facts written the way the reader's language does. */
export interface Formats {
  money(amount: number, currency: string): string;
  /** A day of the calendar: the same one everywhere. */
  day(day: Date): string;
  /** A month written `2026-11`, in words. */
  month(period: string): string;
  /** An instant, by the clock of the school. */
  moment(at: Date): string;
}

export type NoticeCatalogue = {
  [S in NoticeSubject]: (notice: NoticeOf<S>, formats: Formats) => NoticeWords;
};
