'use client';

import {
  Briefcase,
  Building2,
  GraduationCap,
  HeartHandshake,
  Loader2,
  type LucideIcon,
  Sparkles,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { useRouter } from '@/i18n/routing';
import { demoLogin, type DemoPersona } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { cn } from '@/lib/utils';

type School = 'primary' | 'kindergarten';
type Role = 'management' | 'teacher' | 'educator' | 'parent' | 'staff';
/** The API takes all eight; the type of the client still lacks the last one. */
type Persona = DemoPersona | 'staff-kindergarten';

/** The accounts of each demo school, from the one that sees the most of it. */
const ACCOUNTS: Record<School, [Role, Persona][]> = {
  primary: [
    ['management', 'admin-primary'],
    ['teacher', 'teacher-primary'],
    ['parent', 'parent-primary'],
    ['staff', 'staff'],
  ],
  kindergarten: [
    ['management', 'admin-kindergarten'],
    ['educator', 'teacher-kindergarten'],
    ['parent', 'parent-kindergarten'],
    ['staff', 'staff-kindergarten'],
  ],
};
const SCHOOLS = Object.keys(ACCOUNTS) as School[];

const ICONS: Record<Role, LucideIcon> = {
  management: Building2,
  teacher: GraduationCap,
  educator: Sparkles,
  parent: HeartHandshake,
  staff: Briefcase,
};

/** Signs in to a demo account, one at a time, and leads to its first page. */
function useDemoLogin() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [opening, setOpening] = useState<Persona | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function open(persona: Persona) {
    setOpening(persona);
    setError(null);
    try {
      setSession(await demoLogin(persona as DemoPersona));
      router.push('/dashboard');
    } catch (err) {
      setError(err);
      setOpening(null);
    }
  }

  return { open, opening, error };
}

interface AccountButtonProps {
  role: Role;
  isOpening: boolean;
  isDisabled: boolean;
  onOpen: () => void;
}

function AccountButton({ role, isOpening, isDisabled, onOpen }: AccountButtonProps) {
  const t = useTranslations('demo.roles');
  const Icon = isOpening ? Loader2 : ICONS[role];
  return (
    <Button
      type="button"
      variant="outline"
      disabled={isDisabled}
      onClick={onOpen}
      className="h-auto min-h-10 justify-start gap-2 whitespace-normal px-3 text-start"
    >
      <Icon
        className={cn('h-4 w-4 shrink-0', isOpening ? 'animate-spin' : 'text-ambre-600')}
        aria-hidden="true"
      />
      {t(role)}
    </Button>
  );
}

/** The demo schools, open to anybody in one press: pick the kind of school, then who to be. */
export function DemoAccountsBlock() {
  const t = useTranslations('demo');
  const errorMessage = useErrorMessage();
  const titleId = useId();
  const [school, setSchool] = useState<School>('primary');
  const { open, opening, error } = useDemoLogin();

  return (
    <section
      aria-labelledby={titleId}
      className="space-y-3 rounded-lg border border-border bg-surface p-4"
    >
      <h2 id={titleId} className="text-sm font-semibold text-ink-900">
        {t('title')}
      </h2>
      <p className="text-sm text-ink-500">{t('intro')}</p>
      <p className="text-sm font-medium text-ink-700">{t('notice')}</p>

      <Tabs
        label={t('schoolLabel')}
        tabs={SCHOOLS.map((id) => ({ id, label: t(`schools.${id}`) }))}
        active={school}
        onChange={(id) => setSchool(id as School)}
      >
        <div className="mt-3 grid grid-cols-2 gap-2">
          {ACCOUNTS[school].map(([role, persona]) => (
            <AccountButton
              key={persona}
              role={role}
              isOpening={opening === persona}
              isDisabled={opening !== null}
              onOpen={() => void open(persona)}
            />
          ))}
        </div>
      </Tabs>

      {Boolean(error) && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(error)}
        </p>
      )}
    </section>
  );
}
