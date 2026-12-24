import { ErrorState } from '@klasso/ui-mobile';

/** Takes the place of what could not be read: a zero there would be taken for the truth. */
export function DashboardNotLoaded({ onRetry }: { onRetry: () => void }) {
  return (
    <ErrorState
      message="Impossible de charger votre tableau de bord. Vérifiez votre connexion, puis réessayez."
      onRetry={onRetry}
    />
  );
}
