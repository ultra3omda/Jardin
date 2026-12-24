/**
 * What the platform and the sales agents do, and the renewals of sessions. The journal
 * of a school leaves them out; the platform's own shows them. The same test of the API
 * as for `action-names.ts` fails for an action that has no name here.
 */
export const PLATFORM_ACTION_NAMES: Record<string, string> = {
  'admin.audit.viewed': "Journal d'audit consulté",
  'admin.invite_token.mint': 'Invitation créée',
  'admin.invite_token.replace': 'Invitation remplacée',
  'admin.invite_token.revoke': 'Invitation révoquée',
  'admin.tenant.created': 'École créée',
  'admin.tenant.director_email_corrected': 'Adresse du directeur corrigée',
  'admin.tenant.domain_failed': "Adresse propre à l'école en échec",
  'admin.tenant.domain_provisioned': "Adresse propre à l'école créée",
  'admin.tenant.domain_retried': "Adresse propre à l'école relancée",
  'admin.tenant.personas_seeded': 'Premiers comptes créés',
  'auth.refresh': 'Session prolongée',
  'auth.refresh.account_closed': 'Session refusée : compte fermé',
  'auth.refresh.grace_window': 'Session prolongée deux fois de suite',
  'auth.refresh.revoked_token': 'Session refusée : elle était fermée',
  'commercial.agent.created': 'Commercial ajouté',
  'commercial.agent.deactivated': 'Compte de commercial fermé',
  'commercial.agent.reactivated': 'Compte de commercial rouvert',
  'commercial.contract.attached': 'Contrat ajouté',
  'commercial.contract.upload_issued': "Envoi d'un contrat préparé",
  'commercial.organization.created': 'École inscrite',
  'demo.confirmed': 'Demande de démo : accusé de réception envoyé',
  'demo.login': 'Visite de démonstration',
  'demo.requested': 'Démo demandée',
  'demo.status_changed': 'Demande de démo suivie',
  'ops.super_admin.password_reset': 'Mot de passe de la plateforme changé par la maintenance',
};
