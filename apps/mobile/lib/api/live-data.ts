/**
 * How long an answer is good enough to be shown again without asking the API,
 * for what others write during the day: journal, homework, grades, invoices…
 * The rest follows the longer default of lib/query-client.ts.
 */
export const LIVE_DATA_STALE_MS = 30_000;
