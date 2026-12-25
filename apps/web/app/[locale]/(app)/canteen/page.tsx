'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { Tabs } from '@/components/ui/tabs';
import { MenusSection } from '@/components/canteen/menus-section';
import { MealPlansSection } from '@/components/canteen/meal-plans-section';

const TABS = ['menus', 'diets'] as const;

export default function CanteenPage() {
  const t = useTranslations('canteen');
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<string>('menus');

  // The parents read what the direction and the staff write.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  return (
    <div className="space-y-6">
      <Tabs
        label={t('title')}
        tabs={TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))}
        active={tab}
        onChange={setTab}
      >
        {tab === 'menus' && <MenusSection canManage={canManage} />}
        {tab === 'diets' && <MealPlansSection canManage={canManage} />}
      </Tabs>
    </div>
  );
}
