import type * as React from 'react';
import { Fraunces, Public_Sans, JetBrains_Mono, Markazi_Text, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { EVERYWHERE, pickTexts } from '@/components/i18n/given-texts';
import { locales, type Locale } from '@/i18n';
import { siteMetadata } from '@/lib/seo/public-metadata';
import '../globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  // Each axis weighs on every page: only the one browsers use by themselves.
  axes: ['opsz'],
  display: 'swap',
});

const publicSans = Public_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

// The three fonts below are not needed to read most pages: the browser fetches
// them when it meets a text that uses them, instead of before everything else.
const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
  preload: false,
});

const markaziText = Markazi_Text({
  subsets: ['arabic', 'latin'],
  variable: '--font-display-ar',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  preload: false,
});

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  variable: '--font-body-ar',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  preload: false,
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/** No other first segment is a page: robots make them up without end. */
export const dynamicParams = false;

interface Props {
  children: React.ReactNode;
  params: { locale: Locale };
}

export const generateMetadata = ({ params: { locale } }: Pick<Props, 'params'>) =>
  siteMetadata(locale);

export default async function LocaleLayout({ children, params: { locale } }: Props) {
  if (!locales.includes(locale)) notFound();

  // V0 — next-intl v4 setRequestLocale enables static rendering with locale.
  setRequestLocale(locale);

  const messages = await getMessages();
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${fraunces.variable} ${publicSans.variable} ${jetBrainsMono.variable} ${markaziText.variable} ${ibmPlexArabic.variable}`}
    >
      <body className={locale === 'ar' ? 'font-sans-ar antialiased' : 'font-sans antialiased'}>
        <NextIntlClientProvider locale={locale} messages={pickTexts(messages, EVERYWHERE)}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
