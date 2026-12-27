'use client';

import { isHexColor, type TenantBrand } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { brandVariables, isDarkened } from '@/lib/tenant/brand-style-tag';

/** The figure of the counter: any small number, as on the bell. */
const COUNT = 3;

interface LookPreviewProps {
  /** What the school had before this page: what stays when a colour is being typed. */
  before: TenantBrand;
  primaryColor: string;
  secondaryColor: string;
}

/**
 * What the chosen colours give: a real button, a real link and a real counter, painted as the
 * pages will be. A colour too pale to carry white text is shown with its darkened text, and a
 * sentence says so. It only shows: nothing in it takes the keyboard or is read out.
 */
export function LookPreview({ before, primaryColor, secondaryColor }: LookPreviewProps) {
  const t = useTranslations('onboarding');
  const tCommon = useTranslations('common');
  // A colour half typed is not one yet: the preview keeps the one before.
  const colours = brandVariables({
    ...before,
    primaryColor: isHexColor(primaryColor) ? primaryColor : before.primaryColor,
    secondaryColor: isHexColor(secondaryColor) ? secondaryColor : before.secondaryColor,
  });

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-foreground">{t('preview')}</p>
      <div
        aria-hidden="true"
        style={colours as CSSProperties}
        className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-card p-4"
      >
        <Button type="button" tabIndex={-1}>
          {tCommon('save')}
        </Button>
        <Button type="button" variant="secondary" tabIndex={-1}>
          {tCommon('cancel')}
        </Button>
        <span className="text-sm font-medium text-primary underline underline-offset-4">
          {t('previewLink')}
        </span>
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
          {COUNT}
        </span>
      </div>
      {/* Always in the page, so that a screen reader says what comes into it. */}
      <div role="status">
        {isDarkened(colours) && <Notice announce={false}>{t('paleColour')}</Notice>}
      </div>
    </div>
  );
}
