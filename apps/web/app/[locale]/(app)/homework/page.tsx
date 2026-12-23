'use client';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { FamilyHomework } from './family-homework';
import { HomeworkClient } from './homework-client';

export default function HomeworkPage() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <FamilyHomework /> : <HomeworkClient />;
}
