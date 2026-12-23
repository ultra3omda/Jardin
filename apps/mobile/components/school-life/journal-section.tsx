import { useAuthStore } from '@/lib/auth/store';
import { FamilyJournal } from './family-journal';
import { StaffJournal } from './staff-journal';

/** The journal of the day: the staff writes it, the parents read it. */
export function JournalSection() {
  const role = useAuthStore((s) => s.user?.role);
  return role === 'TEACHER' || role === 'SCHOOL_ADMIN' ? <StaffJournal /> : <FamilyJournal />;
}
