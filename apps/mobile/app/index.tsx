import { SessionGate } from '@/components/auth/session-gate';

/**
 * Start page: opens the stored session and sends each person where they belong
 * (home page, set-up of a new school, or login).
 *
 * No choice of school here: the API finds it from the email at login, and asks
 * only when the email belongs to several schools.
 */
export default function Index() {
  return <SessionGate />;
}
