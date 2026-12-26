'use client';

import { useTranslations } from 'next-intl';

import { FigureBand, FigureBandLoading, type BandFigure } from '@/components/admin/figure-band';
import { ToDoPanel, type ToDoItem } from '@/components/dashboard/to-do-panel';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import { getOverview, type Overview } from '@/lib/api/admin-analytics';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** How many figures the band holds, for the shape shown while they are read. */
const FIGURE_COUNT = 5;

export default function AdminOverviewPage() {
  const t = useTranslations('platform.overview');
  const { data, isError, refetch } = useResource<Overview>(['admin', 'overview'], getOverview);

  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} description={t('intro')} />
      {data ? (
        <>
          <ToHandle overview={data} />
          <Figures overview={data} />
        </>
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : (
        <FigureBandLoading count={FIGURE_COUNT} />
      )}
      <Shortcuts />
    </div>
  );
}

/** What waits for the team: the requests nobody has answered yet. */
function ToHandle({ overview: { pendingDemoRequests: count } }: { overview: Overview }) {
  const t = useTranslations('platform.overview');
  const tHome = useTranslations('home.toDo');
  const waiting: ToDoItem = {
    id: 'demo-requests',
    label: t('demosToAnswer', { count }),
    href: '/admin/demo',
    cta: tHome('view'),
    ctaName: t('viewDemos'),
    tone: 'info',
  };
  // Nothing else is counted here: an empty panel would say that nothing waits anywhere.
  if (count === 0) return null;
  return <ToDoPanel items={[waiting]} />;
}

function Figures({ overview }: { overview: Overview }) {
  const t = useTranslations('platform');
  const tFields = useSchoolTexts('fields');
  const { money, number } = useFormats();
  const { activeSubscriptions, arr, currency, mrr } = overview;
  const figures: BandFigure[] = [
    { label: t('overview.schools'), value: number(overview.tenants), href: '/admin/tenants' },
    { label: t('overview.users'), value: number(overview.users) },
    { label: tFields('students'), value: number(overview.students) },
    {
      label: t('revenue.monthly'),
      value: money(mrr, currency),
      isAmount: true,
      note: t('revenue.subscriptionCount', { count: activeSubscriptions }),
    },
    { label: t('revenue.yearly'), value: money(arr, currency), isAmount: true },
  ];
  return <FigureBand label={t('overview.figures')} figures={figures} />;
}

/** Where the platform team goes from here, even when the figures cannot be read. */
function Shortcuts() {
  const t = useTranslations('platform');
  const tHome = useTranslations('home');
  const places = [
    { href: '/admin/tenants', label: t('overview.manageSchools') },
    { href: '/admin/demo', label: t('demo.title') },
    { href: '/admin/analytics', label: t('analytics.link') },
    { href: '/admin/audit', label: t('overview.auditLog') },
  ];
  return (
    <nav aria-label={tHome('shortcuts')}>
      <ul className="flex flex-wrap gap-3">
        {places.map(({ href, label }) => (
          <li key={href}>
            <Button asChild variant="outline">
              <Link href={href}>{label}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
