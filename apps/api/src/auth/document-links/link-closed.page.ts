import { type Locale } from '@ecole-saas/shared';

const TEXTS: Record<Locale, { title: string; text: string }> = {
  fr: {
    title: 'Ce lien ne fonctionne plus',
    text: "Pour protéger vos données, le lien d'un document ne fonctionne que quelques minutes. Retournez dans Klasso et ouvrez de nouveau le document.",
  },
  en: {
    title: 'This link no longer works',
    text: 'To protect your data, the link to a document only works for a few minutes. Go back to Klasso and open the document again.',
  },
  es: {
    title: 'Este enlace ya no funciona',
    text: 'Para proteger tus datos, el enlace de un documento solo funciona unos minutos. Vuelve a Klasso y abre de nuevo el documento.',
  },
  ar: {
    title: 'لم يعد هذا الرابط يعمل',
    text: 'لحماية بياناتك، لا يعمل رابط المستند إلا لبضع دقائق. عد إلى كلاسو وافتح المستند من جديد.',
  },
};

/** Phones load again the pages they had put aside: people do come back to an old link. */
export function linkClosedPage(locale: Locale): string {
  const { title, text } = TEXTS[locale];
  return `<!doctype html>
<html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>body { max-width: 32rem; margin: 3rem auto; padding: 0 1.25rem; font: 1rem/1.6 system-ui, sans-serif; color: #1a2744; background: #fff }</style>
</head>
<body>
<h1>${title}</h1>
<p>${text}</p>
</body>
</html>
`;
}
