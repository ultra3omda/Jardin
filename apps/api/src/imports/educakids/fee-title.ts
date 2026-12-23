/** The only line of an imported invoice, and its title when the export gives none. */
export const IMPORTED_LINE = 'Reprise EducaKids';

const FRENCH_MONTHS: Readonly<Record<string, string>> = {
  january: 'janvier',
  february: 'février',
  march: 'mars',
  april: 'avril',
  may: 'mai',
  june: 'juin',
  july: 'juillet',
  august: 'août',
  september: 'septembre',
  october: 'octobre',
  november: 'novembre',
  december: 'décembre',
};

/** What a family reads at the top of the invoice: « FRAIS SCOLARITE — février ». */
export function feeTitle(fee: string, month: string): string {
  const typed = month.trim();
  const parts = [fee.trim(), FRENCH_MONTHS[typed.toLowerCase()] ?? typed].filter(Boolean);
  return parts.length > 0 ? parts.join(' — ') : IMPORTED_LINE;
}
