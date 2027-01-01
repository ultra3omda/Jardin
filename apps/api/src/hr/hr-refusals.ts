type Refusals<Code extends string> = Record<Code, { code: Code; message: string }>;

function refusals<Code extends string>(sentences: Record<Code, string>): Refusals<Code> {
  const codes = Object.keys(sentences) as Code[];
  return Object.fromEntries(
    codes.map((code) => [code, { code, message: sentences[code] }]),
  ) as Refusals<Code>;
}

/**
 * What the staff file refuses. The web and the phone say it in the language of their reader,
 * under the same codes (`packages/shared/src/refusals`).
 */
export const REFUSAL = refusals({
  HR_ADMIN_REQUIRED: 'Seule la direction gère les contrats, les congés et la paie.',
  EMPLOYEE_NOT_FOUND: "Cette personne ne fait pas partie du personnel de l'établissement.",
  BIRTH_DATE_TO_COME: "Cette date de naissance n'est pas encore passée. Vérifiez l'année.",
  END_BEFORE_START: 'La date de fin ne peut pas être avant la date de début.',
  CONTRACT_NOT_FOUND: "Ce contrat n'existe pas ou a été supprimé.",
  CONTRACT_NOT_STARTED:
    "Ce contrat n'a pas encore commencé. Supprimez-le s'il n'a plus lieu d'être.",
  LEAVE_REQUEST_NOT_FOUND: "Cette demande de congé n'existe pas ou a été retirée.",
  LEAVE_FOR_SOMEONE_ELSE: 'Vous ne pouvez demander un congé que pour vous-même.',
  LEAVE_ALREADY_REVIEWED: 'Cette demande de congé a déjà reçu une réponse. Rechargez la liste.',
  LEAVE_ALREADY_CANCELLED: 'Ce congé est déjà annulé. Rechargez la liste.',
  LEAVE_REFUSAL_REASON_REQUIRED: 'Donnez le motif du refus : la personne concernée le lira.',
  CANNOT_REVIEW_OWN_LEAVE: 'Vous ne pouvez pas traiter votre propre demande de congé.',
  ONLY_PENDING_CANCELLABLE:
    "Votre demande a déjà reçu une réponse : demandez à la direction de l'annuler.",
  NO_ACTIVE_CONTRACT:
    'Aucun contrat de cette personne ne couvre ce mois. Vérifiez les dates de son contrat, puis recommencez.',
  PAYSLIP_NOT_FOUND: "Cette fiche de paie n'existe pas ou a été supprimée.",
  PAYSLIP_COMPONENT_NOT_FOUND: "Cette ligne n'est plus sur la fiche de paie.",
  PAYSLIP_PERIOD_EXISTS:
    'Une fiche de paie existe déjà pour cette période. Ouvrez-la depuis la liste.',
  PAYSLIP_NOT_EDITABLE: 'Cette fiche de paie est émise : elle ne peut plus être modifiée.',
  PAYSLIP_ISSUED:
    'Cette fiche de paie est émise : elle ne peut pas être supprimée. Annulez-la en donnant le motif.',
  PAYSLIP_NOT_ISSUED:
    "Seule une fiche de paie émise peut être annulée. Supprimez le brouillon s'il ne sert plus.",
  PAYSLIP_NEGATIVE_NET:
    "Le net à payer est négatif : les retenues dépassent le brut. Corrigez les lignes avant d'émettre la fiche.",
  ALREADY_ISSUED: 'Cette fiche de paie est déjà émise.',
  DAY_NOT_READABLE: "Cette date n'est pas lisible. Écrivez-la ainsi : 2026-10-15.",
  PAYSLIP_MONTH_TO_COME:
    "Ce mois n'a pas encore commencé. Une fiche de paie se prépare pour le mois en cours ou pour un mois passé.",
  SIMULATION_MONTH_OUT_OF_REACH:
    "Klasso ne connaît pas les règles de paie de ce mois. Choisissez un mois entre janvier 2026 et la fin de l'année prochaine.",
  LEAVE_DAYS_TOO_FAR:
    "Ces dates sont trop loin d'aujourd'hui, ou le congé est trop long. Vérifiez l'année.",
  LEAVE_OVERLAP:
    "Cette personne a déjà un congé, demandé ou accepté, sur une partie de ces jours. Choisissez d'autres jours.",
  CONTRACT_OVERLAP:
    "Cette personne a déjà un contrat sur ces dates. Donnez d'abord une date de fin à l'autre contrat.",
  SALARY_DAY_OUTSIDE_CONTRACT:
    "Ce jour n'est pas dans le contrat. Un nouveau salaire commence après le premier jour du contrat, et avant sa fin.",
  SALARY_CHANGE_BEFORE_START:
    "Le salaire de ce contrat change avant ce jour. Retirez d'abord ce changement de salaire.",
  SALARY_CHANGE_NOT_FOUND: "Ce changement de salaire n'existe pas ou a été retiré.",
  FIXED_TERM_NEEDS_END: 'Un contrat à durée déterminée a une date de fin. Indiquez-la.',
  FIXED_TERM_NEEDS_REASON:
    "La loi n'admet une durée déterminée que dans trois cas. Indiquez lequel.",
  TRIAL_IN_FIXED_TERM: "Un contrat à durée déterminée n'a pas de période d'essai. Retirez-la.",
  TRIAL_BEFORE_START: "La période d'essai ne peut pas finir avant le début du contrat.",
  TRIAL_TOO_LONG: "Une période d'essai dure six mois au plus.",
  TRIAL_RENEWAL_TOO_EARLY:
    "Le renouvellement de l'essai finit après la période d'essai elle-même. Vérifiez les deux dates.",
  TRIAL_RENEWAL_TOO_LONG:
    "Une période d'essai se renouvelle une seule fois, pour la même durée au plus.",
  CONTRACT_NEEDS_HOURS:
    "Indiquez les heures par semaine : un temps partiel et une paie à l'heure en dépendent.",
  CONTRACT_ENDS_AFTER_TERM:
    "Ce jour est après la fin prévue du contrat. Choisissez un jour plus tôt, ou changez d'abord la fin prévue.",
  PAY_BASIS_WITH_SALARY_CHANGES:
    "Le salaire de ce contrat change en cours de route. Retirez d'abord ces changements, puis choisissez la paie au mois ou à l'heure.",
});
