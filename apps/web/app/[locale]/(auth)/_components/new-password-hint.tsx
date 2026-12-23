import { Link } from '@/i18n/routing';

/**
 * The way out for someone whose address is not confirmed and who has no valid
 * link any more: they cannot sign in to ask for another one, but the link to
 * choose a password reaches the same mailbox and confirms it too.
 */
export function NewPasswordHint() {
  return (
    <p>
      Lien perdu ou expiré ?{' '}
      <Link href="/forgot-password" className="font-medium underline underline-offset-4">
        Choisir un nouveau mot de passe
      </Link>{' '}
      confirme aussi votre adresse.
    </p>
  );
}
