'use client';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { ChildrenMarks } from './children-marks';
import { ClassesToMark } from './classes-to-mark';

export default function NotesPage() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <ChildrenMarks /> : <ClassesToMark />;
}
