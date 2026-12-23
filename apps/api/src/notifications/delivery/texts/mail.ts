import type { Locale } from '@ecole-saas/shared';

interface MailWords {
  greeting(firstName: string): string;
  copyLink: string;
  /** Who writes, and how to stop it. */
  footer(school: string): string;
}

/** What surrounds the text of a notice in its mail. */
export const MAIL_WORDS: Record<Locale, MailWords> = {
  fr: {
    greeting: (firstName) => `Bonjour ${firstName},`,
    copyLink: 'Ou copiez ce lien dans votre navigateur :',
    footer: (school) =>
      `${school} vous écrit avec Klasso. Pour ne plus recevoir ces e-mails, ouvrez votre profil.`,
  },
  en: {
    greeting: (firstName) => `Hello ${firstName},`,
    copyLink: 'Or copy this link into your browser:',
    footer: (school) =>
      `${school} writes to you with Klasso. To stop receiving these emails, open your profile.`,
  },
  ar: {
    greeting: (firstName) => `مرحبًا ${firstName}،`,
    copyLink: 'أو انسخوا هذا الرابط في المتصفح:',
    footer: (school) =>
      `تراسلكم ${school} عبر كلاسو. للتوقف عن تلقي هذه الرسائل، افتحوا ملفكم الشخصي.`,
  },
  es: {
    greeting: (firstName) => `Hola, ${firstName}:`,
    copyLink: 'O copia este enlace en tu navegador:',
    footer: (school) =>
      `${school} te escribe con Klasso. Para dejar de recibir estos correos, abre tu perfil.`,
  },
};
