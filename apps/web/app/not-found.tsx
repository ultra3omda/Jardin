import type { Metadata } from 'next';

import { BareDocument, primaryActionStyle } from '@/components/errors/bare-document';
import { defaultLocale } from '@/i18n';
import fr from '@/messages/fr/errors.json';

const texts = fr.page;

export const metadata: Metadata = { title: `${texts.notFoundTitle} — Klasso` };

/** An address without a language, which the middleware leaves alone: `/something.html`. */
export default function RootNotFound() {
  return (
    <BareDocument locale={defaultLocale} title={texts.notFoundTitle} text={texts.notFoundText}>
      <a href="/" style={primaryActionStyle}>
        {texts.home}
      </a>
    </BareDocument>
  );
}
