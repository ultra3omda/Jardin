'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { PageHeader } from '@/components/ui/page-header';
import { ReservedTo } from '@/components/ui/reserved-to';
import { Tabs } from '@/components/ui/tabs';
import { MenusSection } from '@/components/canteen/menus-section';
import { MealPlansSection } from '@/components/canteen/meal-plans-section';

const TABS = ['menus', 'diets'] as const;

export default function CanteenPage() {
  const t = useTranslations('canteen');
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<string>('menus');

  // RBAC (spec §4.8) : SCHOOL_ADMIN + STAFF manage, PARENT reads, TEACHER no access.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';
  const canView = canManage || user?.role === 'PARENT';

  if (!canView) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('title')} />
        <ReservedTo people="staffAndParents" />
      </div>
    );
  }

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
