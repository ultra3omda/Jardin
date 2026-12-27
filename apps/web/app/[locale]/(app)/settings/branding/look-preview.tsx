'use client';

import {
  DEFAULT_BRAND,
  hexToHslTriplet,
  isHexColor,
  SEMANTIC_COLORS,
  textOn,
  type TenantBrand,
} from '@ecole-saas/shared';
import type { CSSProperties } from 'react';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { StatusChip } from '@/components/ui/status-chip';
import { Tabs } from '@/components/ui/tabs';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { brandVariables, isDarkened, type BrandVariables } from '@/lib/tenant/brand-style-tag';

/**
 * The colours of Klasso, from its tokens. `brandVariables` writes nothing for them, so that a page
 * keeps its own; but the page around the preview is painted with what the school saved, and a
 * school that types the colour of Klasso again would be shown its saved one.
 */
const OF_KLASSO: BrandVariables = {
  '--primary': hexToHslTriplet(DEFAULT_BRAND.primaryColor),
  '--primary-foreground': hexToHslTriplet(textOn(DEFAULT_BRAND.primaryColor)),
  '--primary-text': 'var(--primary)',
  '--ring': 'var(--primary)',
  '--secondary': hexToHslTriplet(DEFAULT_BRAND.secondaryColor),
  // The ink of the pages, which `globals.css` writes on the pale tint.
  '--secondary-foreground': hexToHslTriplet(SEMANTIC_COLORS.textDefault),
};

/** Every part of the preview takes its new colour in 180 ms, and at once under « reduce motion ». */
const COLOURS_FADE =
  'motion-safe:[&_*]:!transition-colors [&_*]:!duration-reveal [&_*]:!ease-enter';

const nothing = () => {};

interface LookPreviewProps {
  /** What the school has: what stays while a colour is half typed. */
  before: TenantBrand;
  primaryColor: string;
  secondaryColor: string;
}

/**
 * What the colours being chosen give, before they are saved: the real button, link, tabs and
 * status chip of the pages, painted as `brand-style-tag.ts` will paint them. The chip keeps its
 * green: a status never takes the colour of a school. It only shows: nothing in it takes the
 * keyboard or a click, and a screen reader hears the sentences under it, not its examples.
 */
export function LookPreview({ before, primaryColor, secondaryColor }: LookPreviewProps) {
  const t = useSchoolTexts('settings.look');
  // A colour half typed is not one yet: the preview keeps the one before.
  const chosen = brandVariables({
    ...before,
    primaryColor: isHexColor(primaryColor) ? primaryColor : before.primaryColor,
    secondaryColor: isHexColor(secondaryColor) ? secondaryColor : before.secondaryColor,
  });
  const colours = { ...OF_KLASSO, ...chosen } as CSSProperties;

  return (
    <div className="space-y-3" style={colours}>
      <p className="text-sm font-medium text-foreground">{t('preview')}</p>
      <div
        aria-hidden="true"
        // Nothing inside can be reached or pressed. React 18 writes the attribute only when it is
        // given as a text, which its types do not expect.
        {...({ inert: '' } as object)}
        className={`space-y-4 rounded-lg border border-hairline bg-card p-4 ${COLOURS_FADE}`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button">{t('previewButton')}</Button>
          <Button type="button" variant="secondary">
            {t('previewSecond')}
          </Button>
          <span className="text-sm font-medium text-primary underline underline-offset-4">
            {t('previewLink')}
          </span>
        </div>
        <Tabs
          label={t('preview')}
          tabs={[
            { id: 'chosen', label: t('previewTab') },
            { id: 'other', label: t('previewOtherTab') },
          ]}
          active="chosen"
          onChange={nothing}
        >
          {null}
        </Tabs>
        <StatusChip domain="attendance" value="PRESENT">
          {t('previewPresent')}
        </StatusChip>
      </div>
      <p className="text-sm text-muted-foreground">{t('previewStatuses')}</p>
      {/* Always in the page, so that a screen reader says what comes into it. */}
      <div role="status">
        {isDarkened(chosen) && (
          <Notice announce={false}>
            {t('paleColour')}{' '}
            <span className="inline-flex items-center gap-2 font-medium text-primary">
              <span aria-hidden="true" className="inline-block h-4 w-4 rounded-sm bg-current" />
              {t('textTint')}
            </span>
          </Notice>
        )}
      </div>
    </div>
  );
}
