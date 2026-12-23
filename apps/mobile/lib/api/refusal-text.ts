/** What went wrong and what to do, when the server only gives a status. */
const SENTENCE_OF_STATUS: Record<number, string> = {
  400: 'Certaines informations ne sont pas valides. Vérifiez votre saisie, puis réessayez.',
  401: 'Votre session a expiré, reconnectez-vous.',
  403: "Vous n'avez pas les droits nécessaires pour cette action.",
  404: 'Cet élément est introuvable. Il a peut-être été supprimé.',
  409: "Cette action entre en conflit avec des données existantes. Rouvrez l'écran, puis réessayez.",
  413: 'Ce fichier est trop volumineux.',
  429: 'Trop de tentatives. Patientez une minute, puis réessayez.',
};

const NO_USABLE_ANSWER = 'Le serveur ne répond pas correctement. Réessayez dans quelques instants.';

/**
 * The sentence shown for a refused request. The server's own text is kept when
 * it was written for users: only a refusal with a code has one. Without a code
 * it comes from the framework or from a developer, in English.
 */
export function refusalText(status: number, body: { code?: unknown; message?: unknown }): string {
  const { code, message } = body;
  const isForUsers = typeof code === 'string' && typeof message === 'string' && message !== code;
  return isForUsers ? message : (SENTENCE_OF_STATUS[status] ?? NO_USABLE_ANSWER);
}
