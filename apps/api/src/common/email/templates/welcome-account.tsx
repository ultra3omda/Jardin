import { Button, Section, Text } from '@react-email/components';
import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';

import { EmailLayout, bodyTextStyle, ctaButtonStyle, fallbackUrlStyle } from './layout';

export interface WelcomeAccountEmailProps {
  firstName: string;
  schoolName: string;
  /** Single-use link through which the person chooses a password. */
  passwordUrl: string;
  /** Where they sign in from then on. */
  loginUrl: string;
  /** Number of days until the link expires. */
  expiresInDays: number;
  brand?: TenantBrand;
}

/** Sent to a teacher, staff member or parent when the school opens their account. */
export function WelcomeAccountEmail({
  firstName,
  schoolName,
  passwordUrl,
  loginUrl,
  expiresInDays,
  brand,
}: WelcomeAccountEmailProps) {
  const b = brand ?? DEFAULT_BRAND;
  return (
    <EmailLayout
      preview={`${schoolName} vous a ouvert un compte`}
      brand={b}
      tenantName={schoolName}
    >
      <Text style={bodyTextStyle}>Bonjour {firstName},</Text>
      <Text style={bodyTextStyle}>
        {schoolName} vous a ouvert un compte sur Klasso. Choisissez votre mot de passe pour y
        accéder. Ce lien vous est personnel, ne fonctionne qu&apos;une fois et expire dans{' '}
        {expiresInDays} jours.
      </Text>
      <Section style={{ margin: '24px 0' }}>
        <Button href={passwordUrl} style={ctaButtonStyle(b)}>
          Choisir mon mot de passe
        </Button>
      </Section>
      <Text style={bodyTextStyle}>
        Vous vous connecterez ensuite avec cette adresse e-mail, sur la page de votre école :
      </Text>
      <Text style={fallbackUrlStyle}>{loginUrl}</Text>
      <Text style={bodyTextStyle}>
        Si l&apos;école vous a remis un mot de passe provisoire, il fonctionne aussi sur cette page.
        Si le lien a expiré, utilisez « Mot de passe oublié ».
      </Text>
      <Text style={bodyTextStyle}>
        Le bouton ne répond pas ? Copiez ce lien dans votre navigateur :
      </Text>
      <Text style={fallbackUrlStyle}>{passwordUrl}</Text>
    </EmailLayout>
  );
}

export default WelcomeAccountEmail;
