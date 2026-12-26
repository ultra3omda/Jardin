import { CommercialDashboard } from '@/components/dashboard/commercial-dashboard';
import { HomeScroll } from '@/components/dashboard/home-scroll';
import { ParentDashboard } from '@/components/dashboard/parent-dashboard';
import { SignOutLink } from '@/components/dashboard/sign-out-link';
import { SuperAdminDashboard } from '@/components/dashboard/super-admin-dashboard';
import { TeamDashboard } from '@/components/dashboard/team-dashboard';
import { useAuthStore } from '@/lib/auth/store';

/** The first screen: each role opens on what concerns it (MASTER.md § 2). */
export default function DashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const school = useAuthStore((s) => s.tenant?.type) ?? 'PRIMARY_SCHOOL';

  if (!user) return <HomeScroll>{null}</HomeScroll>;
  switch (user.role) {
    // A parent may have several children: their choice stays at the top of the screen.
    case 'PARENT':
      return <ParentDashboard school={school} />;
    case 'SUPER_ADMIN':
      return (
        <HomeScroll>
          <SuperAdminDashboard />
        </HomeScroll>
      );
    case 'COMMERCIAL':
      return (
        <HomeScroll>
          <CommercialDashboard />
        </HomeScroll>
      );
    // The staff often shares a device: the way out is always in sight.
    case 'STAFF':
      return (
        <HomeScroll actions={<SignOutLink />}>
          <TeamDashboard role="STAFF" school={school} />
        </HomeScroll>
      );
    default:
      return (
        <HomeScroll>
          <TeamDashboard role={user.role} school={school} />
        </HomeScroll>
      );
  }
}
