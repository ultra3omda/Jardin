import type { AnchorHTMLAttributes } from 'react';
import { vi } from 'vitest';

/**
 * Stands for `@/i18n/routing`, which needs a mounted Next.js router:
 *
 *   vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
 */
export function Link({
  href,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }): JSX.Element {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}

/** Always the same router, so that a test can read where a screen went. */
export const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn() };
export const useRouter = () => router;
export const usePathname = () => '/';

/** The address of a page in a language, as the real one writes it: `/fr/students/42`. */
export const getPathname = ({ href, locale }: { href: string; locale: string }): string =>
  `/${locale}${href}`;
