'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The menus of the canteen, and its diets: `?tab=diets`. The tabs are those of `CanteenPages`. */
export default function CanteenPage() {
  return (
    <Suspense>
      <PartOfTheAddress />
    </Suspense>
  );
}

function PartOfTheAddress() {
  const role = useAuthStore((s) => s.user?.role);
  // The parents read what the direction and the staff write.
  const canManage = role === 'SCHOOL_ADMIN' || role === 'STAFF';
  const Part = useSearchParams()?.get('tab') === 'diets' ? MealPlansSection : MenusSection;
  return <Part canManage={canManage} />;
}
