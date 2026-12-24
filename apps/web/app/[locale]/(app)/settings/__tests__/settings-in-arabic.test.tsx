import { DEFAULT_BRAND } from '@ecole-saas/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import BrandingLayout from '../branding/layout';
import BrandingSettingsPage from '../branding/page';
import EstablishmentLayout from '../establishment/layout';
import EstablishmentPage from '../establishment/page';

const look = { ...DEFAULT_BRAND, logoUrl: 'https://files.klasso.tn/logo.png' };
const routes = { '/api/admin/tenant/branding': () => look };

/** A colour that is not one, a file that is not a picture, then the question about Klasso. */
async function makeEveryMistake(user: UserEvent): Promise<void> {
  const [colour] = await screen.findAllByRole('textbox');
  fireEvent.change(colour!, { target: { value: '1' } });
  await user.click(document.querySelector('[type="submit"]')!);
  for (const input of document.querySelectorAll('[type="file"]')) {
    fireEvent.change(input, {
      target: { files: [new File(['1'], '1', { type: 'application/pdf' })] },
    });
  }
  await screen.findAllByRole('alert');
  await user.click(screen.getAllByRole('button').at(-1)!);
  within(await screen.findByRole('dialog'));
}

readsInArabic('The appearance of a school', {
  role: 'SCHOOL_ADMIN',
  page: () => (
    <BrandingLayout>
      <BrandingSettingsPage />
    </BrandingLayout>
  ),
  routes,
  open: makeEveryMistake,
});

readsInArabic('The appearance, for the platform', {
  role: 'SUPER_ADMIN',
  page: () => (
    <BrandingLayout>
      <BrandingSettingsPage />
    </BrandingLayout>
  ),
  routes,
});

readsInArabic('The page of the school', {
  role: 'SCHOOL_ADMIN',
  page: () => {
    useAuthStore.setState(({ user, tenant }) => ({
      user: user && { ...user, firstName: 'سلمى', lastName: 'بن عمر', email: '1@2.3' },
      tenant: tenant && { ...tenant, id: '42', slug: '2026', locale: 'ar' },
    }));
    return (
      <EstablishmentLayout>
        <EstablishmentPage />
      </EstablishmentLayout>
    );
  },
  routes: {},
});
