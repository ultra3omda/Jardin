'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { PictoArch } from '@/components/pictos/arch';
import { Link } from '@/i18n/routing';
import { DOMAIN_LOOKS } from '@/lib/nav/domain-looks';
import type { PageId } from '@/lib/nav/icons';
import type { NavSection } from '@/lib/nav/use-menu';
import { cn } from '@/lib/utils';

import { DomainPages } from './domain-pages';
import { MenuSkeleton } from './menu-skeleton';
import type { useDomains } from './use-domains';

/** The first screen keeps the name of its domain, « Accueil »: that is where everybody starts. */
const FIRST_SCREEN: PageId = 'dashboard';

const ROW =
  'flex min-h-12 w-full items-center gap-3 rounded-2xl py-1 pe-3 ps-1.5 text-start text-[0.9375rem] leading-5 text-foreground duration-press ease-standard focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors';

interface Props {
  domains: ReturnType<typeof useDomains>;
  /** Once a page is chosen: the menu of a phone goes away. */
  onNavigate?: () => void;
}

/**
 * The whole menu in one column: the domains, each with its sign and its colour, and under the one
 * that is open, its pages. It has the same width on every page, and nothing opens over the page.
 */
export function DomainList({ domains: { sections, page, openId, toggle }, onNavigate }: Props) {
  const t = useTranslations('shell');
  if (sections.length === 0) return <MenuSkeleton />;

  return (
    <nav
      aria-label={t('domainList')}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 [scrollbar-width:thin]"
    >
      <ul className="space-y-0.5">
        {sections.map((section) => {
          const isHere = section.id === page?.section.id;
          return (
            <li key={section.id}>
              {section.items.length === 1 ? (
                <OnlyPage section={section} isHere={isHere} onNavigate={onNavigate} />
              ) : (
                <Domain
                  section={section}
                  isHere={isHere}
                  isOpen={section.id === openId}
                  currentHref={isHere ? page?.item.href : undefined}
                  onToggle={() => toggle(section.id)}
                  onNavigate={onNavigate}
                />
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Sign({ section: { id } }: { section: NavSection }) {
  const { picto, tint } = DOMAIN_LOOKS[id];
  return <PictoArch picto={picto} tint={tint} size="sm" />;
}

interface EntryProps {
  section: NavSection;
  /** The page that is read belongs to it. */
  isHere: boolean;
  onNavigate?: () => void;
}

/**
 * A domain of a single page leads straight to it, under the name of that page: « Mes factures »
 * says more than « Finance ».
 */
function OnlyPage({ section, isHere, onNavigate }: EntryProps) {
  const [only] = section.items;
  if (!only) return null;
  return (
    <Link
      href={only.href}
      onClick={onNavigate}
      aria-current={isHere ? 'page' : undefined}
      className={cn(ROW, isHere ? 'bg-primary/10 font-semibold' : 'font-medium hover:bg-accent')}
    >
      <Sign section={section} />
      <span className="min-w-0 flex-1 break-words">
        {only.id === FIRST_SCREEN ? section.label : only.label}
      </span>
    </Link>
  );
}

interface DomainProps extends EntryProps {
  isOpen: boolean;
  currentHref: string | undefined;
  onToggle: () => void;
}

function Domain({ section, isHere, isOpen, currentHref, onToggle, onNavigate }: DomainProps) {
  const pagesId = useId();
  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={isOpen ? pagesId : undefined}
        aria-current={isHere ? 'true' : undefined}
        className={cn(ROW, 'hover:bg-accent', isHere ? 'font-semibold' : 'font-medium')}
      >
        <Sign section={section} />
        <span className="min-w-0 flex-1 break-words">{section.label}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted-foreground duration-reveal ease-standard motion-safe:transition-transform',
            isOpen && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>
      {isOpen && (
        <DomainPages
          id={pagesId}
          section={section}
          currentHref={currentHref}
          onNavigate={onNavigate}
        />
      )}
    </>
  );
}
