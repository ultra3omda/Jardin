import type { TenantBrand } from '@ecole-saas/shared';
import { Button, Section, Text } from '@react-email/components';
import type { ReactElement } from 'react';

import {
  EmailLayout,
  bodyTextStyle,
  ctaButtonStyle,
  fallbackUrlStyle,
} from '../../common/email/templates/layout';

export interface DirectorInvitationEmailProps {
  /** Whoever invites: somebody at Klasso, or « Klasso » itself. */
  inviterName: string;
  schoolName: string;
  brand: TenantBrand;
  /** Address of the page where the reader joins the school. */
  registerUrl: string;
  expiresInDays: number;
}

/** Asks somebody to take over a school which is already prepared for them. */
export function DirectorInvitationEmail({
  inviterName,
  schoolName,
  brand,
  registerUrl,
  expiresInDays,
}: DirectorInvitationEmailProps): ReactElement {
  return (
    <EmailLayout
      preview={`Rejoignez ${schoolName} sur Klasso`}
      brand={brand}
      tenantName={schoolName}
    >
      <Text style={bodyTextStyle}>Bonjour,</Text>
      <Text style={bodyTextStyle}>
        {inviterName} vous invite à diriger l&apos;espace de {schoolName} sur Klasso. Cet espace est
        déjà créé : il ne vous reste qu&apos;à indiquer votre nom et à choisir un mot de passe.
      </Text>
      <Section style={{ margin: '24px 0' }}>
        <Button href={registerUrl} style={ctaButtonStyle(brand)}>
          Rejoindre {schoolName}
        </Button>
      </Section>
      <Text style={bodyTextStyle}>
        Ce lien vous est réservé. Il sert une seule fois et expire dans {expiresInDays} jours.
      </Text>
      <Text style={bodyTextStyle}>Ou copiez-collez-le dans votre navigateur :</Text>
      <Text style={fallbackUrlStyle}>{registerUrl}</Text>
    </EmailLayout>
  );
}
