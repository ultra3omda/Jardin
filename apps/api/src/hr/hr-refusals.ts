type Refusals<Code extends string> = Record<Code, { code: Code; message: string }>;

function refusals<Code extends string>(sentences: Record<Code, string>): Refusals<Code> {
  const codes = Object.keys(sentences) as Code[];
  return Object.fromEntries(
    codes.map((code) => [code, { code, message: sentences[code] }]),
  ) as Refusals<Code>;
}

/**
 * What somebody reads when the staff file refuses something. The phone shows these sentences
 * as they are; the web has its own, in each language, under the same codes.
 */
export const REFUSAL = refusals({
  HR_ADMIN_REQUIRED: 'Seule la direction gère les contrats, les congés et la paie.',
  EMPLOYEE_NOT_FOUND: "Cette personne ne fait pas partie du personnel de l'établissement.",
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
});
