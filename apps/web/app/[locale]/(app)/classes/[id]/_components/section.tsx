'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { DetailSection } from '@/components/crud/detail-page';
import { Button } from '@/components/ui/button';

/** Opens the form of a section, and closes it. */
export interface SectionForm {
  isOpen: boolean;
  /** What the form adds: « Ajouter un cours ». */
  label: string;
  onToggle: () => void;
}

interface Props {
  title: ReactNode;
  /** Left out for those who can only read. */
  form?: SectionForm;
  children: ReactNode;
}

/** One subject of the page of a class, with the button that opens its form. */
export function Section({ title, form, children }: Props) {
  const t = useTranslations('common');
  return (
    <DetailSection
      title={title}
      action={
        form && (
          <Button
            type="button"
            variant="outline"
            aria-expanded={form.isOpen}
            onClick={form.onToggle}
          >
            {form.isOpen ? t('close') : form.label}
          </Button>
        )
      }
    >
      {children}
    </DetailSection>
  );
}
