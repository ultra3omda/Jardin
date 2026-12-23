'use client';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { FamilyJournal } from './family-journal';
import { StaffJournal } from './staff-journal';

export default function JournalPage() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <FamilyJournal /> : <StaffJournal />;
}
