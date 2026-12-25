import type { Locale } from '@ecole-saas/shared';
import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components';
import type { CSSProperties, ReactElement } from 'react';

import { SUPPORT_EMAIL } from '../../common/contact';

interface ConfirmationCopy {
  brand: string;
  subject: string;
  greeting: string;
  received: string;
  next: string;
  reference: string;
  question: string;
  notYou: string;
}

const COPY: Record<Locale, ConfirmationCopy> = {
  fr: {
    brand: 'Klasso',
    subject: 'Nous avons bien reçu votre demande de démo',
    greeting: 'Bonjour,',
    received: 'Nous avons bien reçu votre demande de démonstration de Klasso.',
    next: 'Un membre de notre équipe vous recontactera par e-mail ou par téléphone pour convenir d’un rendez-vous. Vous n’avez rien à préparer.',
    reference: 'Référence de votre demande :',
    question: 'Une question, une précision à ajouter ? Écrivez-nous :',
    notYou:
      'Vous n’êtes pas à l’origine de cette demande ? Ignorez ce message : aucun compte n’a été créé.',
  },
  en: {
    brand: 'Klasso',
    subject: 'We have received your demo request',
    greeting: 'Hello,',
    received: 'We have received your request for a demonstration of Klasso.',
    next: 'A member of our team will contact you by e-mail or phone to arrange a time. There is nothing you need to prepare.',
    reference: 'Your request reference:',
    question: 'A question, or something to add? Write to us:',
    notYou:
      'If you did not make this request, simply ignore this message: no account has been created.',
  },
  es: {
    brand: 'Klasso',
    subject: 'Hemos recibido tu solicitud de demo',
    greeting: 'Hola:',
    received: 'Hemos recibido tu solicitud de demostración de Klasso.',
    next: 'Una persona de nuestro equipo te contactará por correo electrónico o por teléfono para acordar una cita. No tienes que preparar nada.',
    reference: 'Referencia de tu solicitud:',
    question: '¿Una pregunta o algo que añadir? Escríbenos:',
    notYou: 'Si no has hecho esta solicitud, ignora este mensaje: no se ha creado ninguna cuenta.',
  },
  ar: {
    brand: 'كلاسو',
    subject: 'لقد تلقّينا طلبكم لعرض توضيحي',
    greeting: 'تحية طيبة،',
    received: 'لقد تلقّينا طلبكم للحصول على عرض توضيحي لمنصة كلاسو.',
    next: 'سيتواصل معكم أحد أعضاء فريقنا عبر البريد الإلكتروني أو الهاتف لتحديد موعد. لا يلزمكم تحضير أي شيء.',
    reference: 'مرجع طلبكم:',
    question: 'هل لديكم سؤال أو معلومة تودّون إضافتها؟ راسلونا على:',
    notYou: 'إن لم تكونوا أنتم من أرسل هذا الطلب، فتجاهلوا هذه الرسالة: لم يُنشأ أي حساب.',
  },
};

export function prospectConfirmationSubject(locale: Locale): string {
  const { brand, subject } = COPY[locale];
  return `${brand} — ${subject}`;
}

/**
 * Tells the prospect, in the language of the page they used, that the request
 * arrived and what happens next.
 *
 * It takes nothing that was typed in the form on purpose: the address may have
 * been given by somebody else, and this e-mail must not carry their words.
 */
export function ProspectConfirmationEmail({
  locale,
  requestId,
}: {
  locale: Locale;
  requestId: string;
}): ReactElement {
  const copy = COPY[locale];
  const direction = locale === 'ar' ? 'rtl' : 'ltr';
  const text: CSSProperties = { ...textStyle, textAlign: direction === 'rtl' ? 'right' : 'left' };

  return (
    <Html lang={locale} dir={direction}>
      <Head />
      <Preview>{copy.subject}</Preview>
      <Body dir={direction} style={bodyStyle}>
        <Container style={containerStyle}>
          <Section style={headerStyle}>
            <Text style={brandStyle}>{copy.brand}</Text>
          </Section>
          <Section style={{ padding: '24px' }}>
            <Text style={text}>{copy.greeting}</Text>
            <Text style={text}>{copy.received}</Text>
            <Text style={text}>{copy.next}</Text>
            <Text style={text}>
              {copy.reference} <span dir="ltr">{requestId}</span>
            </Text>
            <Text style={text}>
              {copy.question} <Link href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</Link>
            </Text>
          </Section>
          <Hr style={{ borderColor: '#e2e8f0', margin: '0 24px 16px' }} />
          <Text style={{ ...text, ...footerStyle }}>{copy.notYou}</Text>
        </Container>
      </Body>
    </Html>
  );
}

const bodyStyle: CSSProperties = {
  backgroundColor: '#fafbfc',
  fontFamily: "'Segoe UI', Tahoma, Roboto, Helvetica, Arial, sans-serif",
  margin: 0,
  padding: 0,
};

const containerStyle: CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  margin: '0 auto',
  maxWidth: '560px',
  overflow: 'hidden',
};

const headerStyle: CSSProperties = {
  backgroundColor: '#0f1419',
  padding: '20px 24px',
  textAlign: 'center',
};

const brandStyle: CSSProperties = {
  color: '#ffffff',
  fontSize: '20px',
  fontWeight: 600,
  margin: 0,
};

const textStyle: CSSProperties = {
  color: '#0f1419',
  fontSize: '15px',
  lineHeight: '24px',
  margin: '0 0 16px',
};

const footerStyle: CSSProperties = {
  color: '#475569',
  fontSize: '12px',
  lineHeight: '18px',
  margin: 0,
  padding: '0 24px 16px',
};
