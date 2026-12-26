import { MyChildrenScreen } from '@/components/students/my-children';
import { StaffStudentsScreen } from '@/components/students/staff-students';
import { useAuthStore } from '@/lib/auth/store';

/** The pupils of the school for its staff; for a parent, their own children. */
export default function StudentsListScreen() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'PARENT') return <MyChildrenScreen />;
  return <StaffStudentsScreen isAdmin={role === 'SCHOOL_ADMIN'} />;
}
