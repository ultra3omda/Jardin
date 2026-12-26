'use client';

import { useTranslations } from 'next-intl';

import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { SectionTabs } from '@/components/crud/section-tabs';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The menus and the diets of the canteen. `?tab=diets` opens the diets. */
export default function CanteenPage() {
  const t = useTranslations('canteen');
  const user = useAuthStore((s) => s.user);

  // The parents read what the direction and the staff write.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  return (
    <SectionTabs
      label={t('title')}
      sections={{
        menus: { label: t('tabs.menus'), Section: MenusSection },
        diets: { label: t('tabs.diets'), Section: MealPlansSection },
      }}
      sectionProps={{ canManage }}
    />
  );
}
