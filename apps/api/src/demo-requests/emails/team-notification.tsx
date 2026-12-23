import type { Locale } from '@ecole-saas/shared';
import { Hr, Link, Section, Text } from '@react-email/components';
import type { ReactElement, ReactNode } from 'react';

import { EmailLayout, bodyTextStyle } from '../../common/email/templates/layout';
import type { CreateDemoRequestDto } from '../dto/demo-request.dto';

const TITLE = 'Nouvelle demande de démo';

const LANGUAGE_NAMES: Record<Locale, string> = {
  fr: 'français',
  en: 'anglais',
  es: 'espagnol',
  ar: 'arabe',
};

interface TeamNotificationProps {
  requestId: string;
  request: CreateDemoRequestDto;
}

export function teamNotificationSubject(schoolName: string): string {
  return `[Klasso] ${TITLE} — ${schoolName}`;
}

/** Internal e-mail, always in French: who to call back, and in which language. */
export function TeamNotificationEmail({ requestId, request }: TeamNotificationProps): ReactElement {
  return (
    <EmailLayout preview={`${TITLE} — ${request.schoolName}`} tenantName="Klasso">
      <Text style={{ ...bodyTextStyle, fontWeight: 600, fontSize: '18px' }}>{TITLE}</Text>
      <Section>
        <Field label="Nom">
          {request.firstName} {request.lastName}
        </Field>
        <Field label="Établissement">{request.schoolName}</Field>
        <Field label="Nombre d’élèves">{request.studentsCount}</Field>
        <Field label="E-mail">
          <Link href={`mailto:${request.email}`}>{request.email}</Link>
        </Field>
        {request.phone ? (
          <Field label="Téléphone">
            <Link href={`tel:${request.phone.replace(/[\s-]/g, '')}`}>{request.phone}</Link>
          </Field>
        ) : null}
        <Field label="Langue du prospect">{LANGUAGE_NAMES[request.locale]}</Field>
        {request.message ? (
          <Field label="Message">
            <span style={{ whiteSpace: 'pre-wrap' }}>{request.message}</span>
          </Field>
        ) : null}
      </Section>
      <Hr style={{ borderColor: '#e2e8f0', margin: '16px 0' }} />
      <Text style={{ ...bodyTextStyle, color: '#475569', fontSize: '12px', margin: 0 }}>
        Référence {requestId}. Cette demande figure aussi dans le back-office, rubrique « Demandes
        de démo ».
      </Text>
    </EmailLayout>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <Text style={{ color: '#0f1419', fontSize: '14px', lineHeight: '20px', margin: '0 0 12px' }}>
      <span style={{ color: '#475569', fontSize: '12px', fontWeight: 600 }}>{label}</span>
      <br />
      {children}
    </Text>
  );
}
