import { useTranslations } from 'next-intl';

import { EXAMPLE_ATTENDANCE, EXAMPLE_KPIS, EXAMPLE_TO_DO } from '../example-school';

/**
 * HeroMockup — CSS-built Klasso dashboard preview for the landing hero, with the labels of the
 * real dashboard and the figures of a made-up school.
 *
 * 100% JSX/CSS, no image. Uses `animate-float` (Tailwind keyframe in tailwind.config.ts) for the
 * gentle levitation effect. Hidden from screen readers: `DashboardMockup`, further down the page,
 * says the same in readable form.
 */

const LINE = 'rgba(255,255,255,0.06)';

const KPI_COLOURS: Record<(typeof EXAMPLE_KPIS)[number]['key'], string> = {
  students: '96,165,250',
  attendance: '52,211,153',
  latePayments: '248,113,113',
  average: '242,104,63',
};

const ATTENDANCE_COLOURS: Record<(typeof EXAMPLE_ATTENDANCE)[number]['key'], string> = {
  present: '#34d399',
  absent: '#f87171',
  late: '#fbbf24',
  excused: '#94a3b8',
};

export function HeroMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[540px] px-4 sm:px-0" aria-hidden>
      {/* Ambre ambient glow */}
      <div
        className="animate-glow-pulse pointer-events-none absolute -inset-8 rounded-3xl blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at 60% 40%, rgba(251,177,60,0.32) 0%, transparent 65%)',
        }}
      />
      {/* Secondary blue glow */}
      <div
        className="pointer-events-none absolute -inset-8 rounded-3xl opacity-15 blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at 30% 70%, rgba(96,165,250,0.4) 0%, transparent 60%)',
        }}
      />

      {/* ── Browser window card — floats gently ── */}
      <div
        className="animate-float relative overflow-hidden rounded-2xl"
        style={{
          background: 'linear-gradient(170deg, #0d1828 0%, #080f1a 100%)',
          border: `1px solid ${LINE}`,
          boxShadow:
            '0 40px 80px -16px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.04), inset 0 1px 0 rgba(255,255,255,0.06)',
        }}
      >
        <BrowserBar />
        <div className="flex">
          <Sidebar />
          <Dashboard />
        </div>
      </div>
    </div>
  );
}

function BrowserBar() {
  const t = useTranslations('landing.dashboardMockup');
  return (
    <div
      className="flex items-center gap-1.5 px-4 py-3"
      style={{ background: 'rgba(0,0,0,0.35)', borderBottom: `1px solid ${LINE}` }}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: '#ff5f57' }} />
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: '#febc2e' }} />
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: '#28c840' }} />
      <span className="ms-3 flex-1 truncate rounded-md bg-white/5 px-3 py-1 text-[11px] text-white/60">
        {t('school')}
      </span>
    </div>
  );
}

function Sidebar() {
  return (
    <div
      className="flex w-14 flex-shrink-0 flex-col items-center gap-3 px-3 py-5"
      style={{ background: 'rgba(0,0,0,0.22)', borderInlineEnd: `1px solid ${LINE}` }}
    >
      <div
        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold"
        style={{ background: '#f2683f', color: '#0f1419' }}
      >
        K
      </div>
      <div
        className="h-8 w-8 flex-shrink-0 rounded-lg"
        style={{
          background: 'rgba(251,177,60,0.14)',
          border: '1px solid rgba(251,177,60,0.22)',
        }}
      />
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="h-8 w-8 flex-shrink-0 rounded-lg bg-white/5" />
      ))}
    </div>
  );
}

function Dashboard() {
  const t = useTranslations('landing.dashboardMockup');
  return (
    <div className="min-w-0 flex-1 space-y-5 p-4 sm:p-5">
      <div>
        <p className="text-sm font-semibold text-white">{t('heading')}</p>
        <p className="mt-0.5 text-[11px] text-white/60">{t('subtitle')}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {EXAMPLE_KPIS.map(({ key, value, suffix }) => (
          <div
            key={key}
            className="rounded-xl p-2.5"
            style={{
              background: `rgba(${KPI_COLOURS[key]},0.10)`,
              border: `1px solid rgba(${KPI_COLOURS[key]},0.20)`,
            }}
          >
            <p
              className="font-mono text-base font-bold leading-none"
              style={{ color: `rgb(${KPI_COLOURS[key]})` }}
            >
              {value}
              {suffix}
            </p>
            <p className="mt-1.5 text-[10px] leading-tight text-white/60">{t(`kpis.${key}`)}</p>
          </div>
        ))}
      </div>

      <div>
        <p className="mb-2 text-[11px] font-medium text-white/75">{t('toDo.title')}</p>
        <ul className="space-y-1.5 text-[11px] text-white/60">
          <ToDo colour="#f87171" text={t('toDo.payments', EXAMPLE_TO_DO.payments)} />
          <ToDo colour="#fbbf24" text={t('toDo.absences', EXAMPLE_TO_DO.absences)} />
        </ul>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-medium text-white/75">{t('attendance.title')}</p>
        <div className="grid grid-cols-4 gap-2">
          {EXAMPLE_ATTENDANCE.map(({ key, value }) => (
            <div key={key} className="min-w-0 rounded-lg bg-white/5 p-2">
              <p
                className="font-mono text-sm font-bold leading-none"
                style={{ color: ATTENDANCE_COLOURS[key] }}
              >
                {value}
              </p>
              <p className="mt-1 truncate text-[10px] text-white/60">{t(`attendance.${key}`)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ToDo({ colour, text }: { colour: string; text: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: colour }} />
      <span className="min-w-0">{text}</span>
    </li>
  );
}
