'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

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

export function Section({ title, form, children }: Props) {
  const t = useTranslations('common');
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-medium">{title}</h2>
        {form && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={form.isOpen}
            onClick={form.onToggle}
          >
            {form.isOpen ? t('close') : form.label}
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}
