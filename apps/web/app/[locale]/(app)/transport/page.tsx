'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { Tabs } from '@/components/ui/tabs';
import { RoutesSection } from '@/components/transport/routes-section';
import { AssignmentsSection } from '@/components/transport/assignments-section';

const TABS = ['lines', 'assignments'] as const;

export default function TransportPage() {
  const t = useTranslations('transport');
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<string>('lines');

  // The parents read what the direction and the staff write.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  return (
    <div className="space-y-6">
      <Tabs
        label={t('title')}
        tabs={TABS.map((id) => ({ id, label: t(id) }))}
        active={tab}
        onChange={setTab}
      >
        {tab === 'lines' && <RoutesSection canManage={canManage} />}
        {tab === 'assignments' && <AssignmentsSection canManage={canManage} />}
      </Tabs>
    </div>
  );
}
