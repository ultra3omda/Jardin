import { AlertCircle, ArrowLeft, Mail } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Link } from '@/i18n/routing';
import { SUPPORT_EMAIL } from '@/lib/config/contact';

import { ResultTitle } from '../../_components/result-title';

/**
 * Shown when the user lands on /register without a ?token= query param.
 * Invite-only since V1.5 (Q4=B) — public self-service signup is disabled.
 */
export function NoInviteCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">Inscription sur invitation</CardTitle>
        <CardDescription>
          La création d&apos;un établissement sur Klasso se fait uniquement sur invitation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Si vous avez reçu un lien par email, ouvrez-le directement — il contient le jeton
          d&apos;inscription nécessaire.
        </p>
        <Button asChild className="w-full">
          <Link href="/#demo-form">Demander une démo</Link>
        </Button>
        <SupportAddress />
      </CardContent>
      <CardFooter>
        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Retour à la connexion
        </Link>
      </CardFooter>
    </Card>
  );
}

/** The link leads nowhere: said before anything is typed. */
export function UnusableInviteCard({ reason }: { reason: string }) {
  return (
    <Card>
      <CardHeader>
        <ResultTitle>Invitation inutilisable</ResultTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Refusal>{reason}</Refusal>
        <SupportAddress />
      </CardContent>
      <CardFooter>
        <Button asChild className="w-full">
          <Link href="/login">Se connecter</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

/** Nobody knows what the link is worth yet: it may work in a moment. */
export function UncheckedInviteCard({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  return (
    <Card>
      <CardHeader>
        <ResultTitle>Vérification impossible</ResultTitle>
        <CardDescription>Nous n&apos;avons pas pu vérifier votre invitation.</CardDescription>
      </CardHeader>
      <CardContent>
        <Refusal>{reason}</Refusal>
      </CardContent>
      <CardFooter>
        <Button className="w-full" onClick={onRetry}>
          Réessayer
        </Button>
      </CardFooter>
    </Card>
  );
}

function Refusal({ children }: { children: string }) {
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>Erreur</AlertTitle>
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

function SupportAddress() {
  return (
    <div className="rounded-md border bg-muted/40 p-4">
      <p className="text-sm font-medium">Une question ? Écrivez-nous :</p>
      <a
        href={`mailto:${SUPPORT_EMAIL}?subject=Demande%20d'acc%C3%A8s%20Klasso`}
        className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <Mail className="h-4 w-4" aria-hidden="true" />
        {SUPPORT_EMAIL}
      </a>
    </div>
  );
}
