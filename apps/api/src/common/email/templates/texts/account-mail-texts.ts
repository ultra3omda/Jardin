/** What every mail about an account is made of. */
export interface MailTexts {
  subject: string;
  /** Shown next to the subject in the list of mails. */
  preview: string;
  intro: string;
  button: string;
}

/**
 * The mails about an account, in one language. `sender` is who writes: the
 * school, or Klasso when there is none yet.
 */
export interface AccountMailTexts {
  /** Without a name for whoever has no account yet. */
  greeting(firstName?: string): string;
  /** Before the address of the button, for those whose button does not work. */
  copyLink: string;
  footer(sender: string): string;
  verification(sender: string): MailTexts;
  passwordReset(sender: string): MailTexts & { notYou: string };
  welcome(school: string, days: number): MailTexts & { signIn: string; help: string };
  dataExport(sender: string, until: string): MailTexts & { content: string };
  invitation(inviter: string, school: string | undefined, days: number): MailTexts;
}

/** `7 jours`, `7 أيام`: the unit agrees with the number, whatever the language. */
export function daysIn(language: string): (count: number) => string {
  const format = new Intl.NumberFormat(language, {
    style: 'unit',
    unit: 'day',
    unitDisplay: 'long',
  });
  return (count) => format.format(count);
}
