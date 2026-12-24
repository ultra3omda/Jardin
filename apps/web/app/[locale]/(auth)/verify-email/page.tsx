'use client';

import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';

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
import { ApiError, verifyEmail } from '@/lib/api/client';
import { apiFailure } from '@/lib/api/error-message';
import { useErrorMessage } from '@/lib/api/use-error-message';

import { NewPasswordHint } from '../_components/new-password-hint';
import { ResultTitle } from '../_components/result-title';

/** Shorter than that, the link was cut by the mail program. */
const TOKEN_MIN_LENGTH = 20;

type Status = 'loading' | 'success' | 'error';

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const errorMessage = useErrorMessage();
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<unknown>(null);
  const hasAttempted = useRef(false);

  const verify = useCallback(async () => {
    setStatus('loading');
    try {
      if (token.length < TOKEN_MIN_LENGTH) {
        throw apiFailure(400, 'EMAIL_VERIFICATION_TOKEN_UNKNOWN');
      }
      await verifyEmail(token);
      setStatus('success');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, [token]);

  useEffect(() => {
    if (hasAttempted.current) return;
    hasAttempted.current = true;
    void verify();
  }, [verify]);

  if (status === 'loading') {
    return (
      <Card>
        <CardHeader>
          <CardTitle as="h1">Confirmation en cours…</CardTitle>
          <CardDescription>Validation de votre adresse email.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Patientez un instant…
          </div>
        </CardContent>
      </Card>
    );
  }

  if (status === 'success') {
    return (
      <Card>
        <CardHeader>
          <ResultTitle>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            Email confirmé
          </ResultTitle>
          <CardDescription>Votre adresse email est désormais vérifiée.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Vous pouvez maintenant vous connecter à votre espace Klasso.
          </p>
        </CardContent>
        <CardFooter>
          <Button asChild className="w-full">
            <Link href="/login">
              Se connecter
              <ArrowRight className="ms-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  // Without a refusal of the link itself, the same link may work in a moment.
  const isLinkRefused =
    error instanceof ApiError && error.code?.startsWith('EMAIL_VERIFICATION_TOKEN_');

  return (
    <Card>
      <CardHeader>
        <ResultTitle>Vérification impossible</ResultTitle>
        <CardDescription>
          Nous n&apos;avons pas pu valider votre adresse email.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Erreur</AlertTitle>
          <AlertDescription>{errorMessage(error)}</AlertDescription>
        </Alert>
      </CardContent>
      <CardFooter className="flex flex-col gap-3">
        {isLinkRefused ? (
          <div className="text-sm text-muted-foreground">
            <NewPasswordHint />
          </div>
        ) : (
          <Button className="w-full" onClick={() => void verify()}>
            Réessayer
          </Button>
        )}
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Aller à la connexion</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

function VerifyEmailFallback() {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">Chargement…</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Patientez un instant…
        </div>
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerifyEmailFallback />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
