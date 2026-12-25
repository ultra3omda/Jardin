import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EmptyState } from '@/components/ui/empty-state';
import { renderInLocale } from '@/lib/test-utils/render-in-locale';

/** The real links of the site, which write the language in their address. */
vi.mock('@/i18n/routing', (original) => original());

afterEach(cleanup);

describe('An empty list', () => {
  it('leads to the next step in the language of the page', () => {
    renderInLocale(
      <EmptyState icon={null} title="…" action={{ label: 'تسجيل تلميذ', href: '/students/new' }} />,
      'ar',
    );

    expect(screen.getByRole('link', { name: 'تسجيل تلميذ' })).toHaveAttribute(
      'href',
      '/ar/students/new',
    );
  });
});
