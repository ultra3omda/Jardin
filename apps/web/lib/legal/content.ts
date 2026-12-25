/**
 * Legal documents (Klasso) — FR source of truth.
 *
 * ⚠️ TEXTES À FAIRE VALIDER PAR UN JURISTE avant tout usage commercial.
 * L'identité de l'éditeur reste à renseigner dans `PUBLISHER` : une ligne dont
 * la valeur manque n'est pas affichée. Rédigés pour le marché tunisien (loi organique n°2004-63 sur la
 * protection des données personnelles + INPDP) et alignés RGPD (UE) pour les
 * prospects/clients européens.
 *
 * La version française fait foi. Les pages portent un préfixe de locale dans
 * l'URL mais le contenu juridique reste en français (langue officielle du
 * contrat de service).
 */

export interface LegalSection {
  heading: string;
  /** Paragraphs (rendered as <p>). Use a leading "- " for list items. */
  body: string[];
}

export interface LegalDoc {
  slug: 'privacy' | 'terms' | 'legal-notice' | 'cookies';
  title: string;
  /** ISO date of last revision. */
  updatedAt: string;
  intro: string[];
  sections: LegalSection[];
}

const LAST_UPDATED = '2026-12-25';

/**
 * Who runs Klasso, for the legal notice. To be supplied by the owner: the law
 * asks for it, and nobody else can know it.
 */
const PUBLISHER: {
  name?: string;
  legalForm?: string;
  address?: string;
  taxId?: string;
  capital?: string;
  representative?: string;
} = {};

const PUBLISHER_NAME = PUBLISHER.name ?? "l'éditeur de Klasso";
const CONTACT_EMAIL = 'support@klasso.tn';

/** « label : value. », or nothing while the value is unknown. */
const known = (label: string, value: string | undefined): string[] =>
  value ? [`${label} : ${value}.`] : [];

export const LEGAL_NOTICE: LegalDoc = {
  slug: 'legal-notice',
  title: 'Mentions légales',
  updatedAt: LAST_UPDATED,
  intro: [
    "Le présent site et le service Klasso sont édités par l'entité ci-dessous. Conformément à la réglementation applicable, les informations suivantes sont portées à la connaissance des utilisateurs.",
  ],
  sections: [
    {
      heading: 'Éditeur',
      body: [
        'Klasso (klasso.tn), service de gestion scolaire pour les écoles primaires et les jardins d’enfants.',
        ...known('Dénomination', PUBLISHER.name),
        ...known('Forme juridique', PUBLISHER.legalForm),
        ...known('Siège social', PUBLISHER.address),
        ...known('Matricule fiscal / RNE', PUBLISHER.taxId),
        ...known('Capital social', PUBLISHER.capital),
        ...known('Représentant légal', PUBLISHER.representative),
        ...known('Contact', CONTACT_EMAIL),
      ],
    },
    {
      heading: 'Hébergement',
      body: [
        'Site, application et base de données : OVHcloud (OVH SAS, 2 rue Kellermann, 59100 Roubaix, France), sur un serveur situé au Canada.',
        'Photos et documents : Cloudflare, Inc. (101 Townsend St, San Francisco, CA 94107, États-Unis), service R2.',
      ],
    },
    {
      heading: 'Propriété intellectuelle',
      body: [
        "L'ensemble des éléments du service (marque « Klasso », logos, interfaces, code, contenus éditoriaux) est protégé par le droit de la propriété intellectuelle et demeure la propriété exclusive de l'éditeur ou de ses concédants. Toute reproduction ou représentation non autorisée est interdite.",
      ],
    },
    {
      heading: 'Responsabilité',
      body: [
        "L'éditeur s'efforce d'assurer l'exactitude des informations diffusées et la disponibilité du service, sans toutefois garantir l'absence totale d'erreurs ou d'interruptions. Les conditions de responsabilité applicables au service souscrit sont précisées dans les Conditions Générales d'Utilisation et de Vente.",
      ],
    },
    {
      heading: 'Contact',
      body: [`Pour toute question : ${CONTACT_EMAIL}.`],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  slug: 'privacy',
  title: 'Politique de confidentialité',
  updatedAt: LAST_UPDATED,
  intro: [
    `La présente politique décrit comment ${PUBLISHER_NAME} (« nous »), en sa qualité de responsable de traitement pour son propre site et de sous-traitant pour le compte des établissements scolaires clients, collecte et traite les données à caractère personnel dans le cadre du service Klasso.`,
    "Klasso traite des données relatives à des enfants et, le cas échéant, des données de santé. Ces données bénéficient d'une protection renforcée. Nous y apportons un soin particulier (voir §5 et §6).",
  ],
  sections: [
    {
      heading: '1. Rôles : responsable de traitement et sous-traitant',
      body: [
        "Pour les données des visiteurs du site public et des prospects (formulaire de démonstration), nous agissons en qualité de responsable de traitement.",
        "Pour les données saisies dans la plateforme par un établissement scolaire (élèves, parents, personnel), l'établissement est responsable de traitement et Klasso agit en qualité de sous-traitant, conformément à l'accord de traitement des données (DPA) annexé au contrat.",
      ],
    },
    {
      heading: '2. Données collectées',
      body: [
        '- Identité et contact : nom, prénom, email, téléphone, adresse.',
        '- Données scolaires : classe, inscriptions, notes, évaluations, bulletins, présences, devoirs.',
        "- Données familiales : lien parent-élève, coordonnées des responsables légaux.",
        "- Données de santé (facultatives, renseignées par l'établissement) : allergies, traitements, visites à l'infirmerie, vaccinations — traitées comme données sensibles.",
        "- Données de facturation : abonnement, transactions de paiement (via le prestataire ClicToPay ; nous ne stockons pas les numéros de carte).",
        "- Données techniques : journaux de connexion, adresse IP, identifiants de session, données de navigation strictement nécessaires (voir la politique cookies).",
      ],
    },
    {
      heading: '3. Finalités et bases légales',
      body: [
        "- Fourniture du service de gestion scolaire (exécution du contrat).",
        "- Gestion des comptes, authentification et sécurité (intérêt légitime et obligation légale).",
        "- Facturation et abonnements (exécution du contrat, obligations comptables).",
        "- Communication relative au service et support (exécution du contrat).",
        "- Traitement des demandes de démonstration (consentement / mesures précontractuelles).",
        "- Les données de santé ne sont traitées que sur la base définie par l'établissement responsable (ex. intérêt vital, mission d'intérêt public scolaire) et avec les garanties appropriées.",
      ],
    },
    {
      heading: '4. Destinataires et sous-traitants ultérieurs',
      body: [
        "Les données ne sont accessibles qu'aux personnels habilités de l'établissement concerné (isolation stricte par établissement) et, pour les besoins techniques, aux sous-traitants suivants :",
        '- OVHcloud : hébergement du site, de l’application et de la base de données, au Canada.',
        '- Cloudflare : stockage des photos et des documents.',
        '- Resend : envoi des emails.',
        '- Orange Tunisie : envoi des SMS, pour les établissements qui les utilisent.',
        '- Expo : notifications sur les téléphones.',
        '- ClicToPay : paiements en ligne.',
        '- Sentry : signalement des pannes de l’application.',
        "Aucune donnée n'est vendue. Aucun transfert n'est réalisé à des fins publicitaires.",
      ],
    },
    {
      heading: '5. Protection des données des mineurs',
      body: [
        "Klasso est destiné à la gestion d'établissements accueillant des mineurs. Les comptes sont créés et administrés par l'établissement et les responsables légaux ; aucun mineur ne crée de compte de sa propre initiative.",
        "L'accès aux données d'un élève est strictement limité aux personnels habilités de son établissement et à ses responsables légaux.",
      ],
    },
    {
      heading: '6. Sécurité',
      body: [
        "- Klasso est construit pour qu'un établissement ne voie jamais les données d'un autre ; des tests automatiques le vérifient à chaque modification du logiciel.",
        "- Mots de passe chiffrés (bcrypt), jetons de session rotatifs et révocables, chiffrement en transit (HTTPS).",
        "- Limitation des accès au strict nécessaire, journalisation des actions sensibles, absence de données personnelles dans les journaux applicatifs.",
      ],
    },
    {
      heading: '7. Durée de conservation',
      body: [
        "Les données sont conservées pour la durée de la relation contractuelle puis archivées ou supprimées conformément aux obligations légales (ex. conservation comptable).",
      ],
    },
    {
      heading: '8. Vos droits',
      body: [
        "Conformément à la loi organique n°2004-63 (Tunisie) et au RGPD (UE) le cas échéant, vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité.",
        `Pour les données saisies par un établissement, adressez votre demande à l'établissement (responsable de traitement). Pour les autres traitements, contactez ${CONTACT_EMAIL}.`,
        "Depuis son profil, chaque utilisateur peut télécharger ses données et supprimer son compte : ses appareils sont alors déconnectés et il ne peut plus entrer dans Klasso. Son nom et ses coordonnées restent sur les dossiers et les factures de l'établissement, à qui il peut en demander l'effacement.",
        "Vous pouvez introduire une réclamation auprès de l'Instance Nationale de Protection des Données Personnelles (INPDP, Tunisie) ou de l'autorité de contrôle compétente.",
      ],
    },
    {
      heading: '9. Modifications',
      body: [
        "La présente politique peut être mise à jour. La date de dernière révision figure en tête de page. Les modifications substantielles seront notifiées aux établissements clients.",
      ],
    },
  ],
};

export const TERMS: LegalDoc = {
  slug: 'terms',
  title: "Conditions Générales d'Utilisation et de Vente (CGU/CGV)",
  updatedAt: LAST_UPDATED,
  intro: [
    `Les présentes conditions régissent l'accès et l'utilisation du service Klasso édité par ${PUBLISHER_NAME}. Toute souscription emporte acceptation pleine et entière des présentes.`,
  ],
  sections: [
    {
      heading: '1. Objet',
      body: [
        "Klasso est une plateforme SaaS de gestion scolaire (élèves, parents, enseignants, pédagogie, communication, finances) proposée par abonnement aux établissements.",
      ],
    },
    {
      heading: '2. Souscription et compte',
      body: [
        "L'accès est réservé aux établissements ayant souscrit un abonnement. L'administrateur de l'établissement est responsable de la confidentialité des identifiants et des habilitations qu'il attribue.",
      ],
    },
    {
      heading: '3. Tarifs et facturation',
      body: [
        "Les tarifs sont exprimés en dinars tunisiens (TND), hors taxes, et facturés par élève selon le palier choisi : Starter 7, Standard 6, Pro 5 TND par élève et par mois ; ou en facturation annuelle 59, 49, 39 TND par élève et par an.",
        "Le montant à chaque échéance est calculé sur la base de l'effectif d'élèves actifs de l'établissement.",
        "Les paiements en ligne sont traités par le prestataire ClicToPay.",
      ],
    },
    {
      heading: '4. Disponibilité et support',
      body: [
        "Nous nous efforçons d'assurer une disponibilité élevée du service. Les engagements de niveau de service (SLA) éventuels sont précisés dans l'offre souscrite. Le support est accessible à " + CONTACT_EMAIL + '.',
      ],
    },
    {
      heading: '5. Obligations du client',
      body: [
        "Le client s'engage à un usage licite du service, à n'y déposer que des données dont il est en droit de disposer, et à respecter la réglementation applicable à la protection des données des personnes concernées (notamment les mineurs).",
      ],
    },
    {
      heading: '6. Protection des données',
      body: [
        "Le traitement des données personnelles est régi par la politique de confidentialité et l'accord de traitement des données (DPA). Klasso agit en qualité de sous-traitant pour les données saisies par l'établissement.",
      ],
    },
    {
      heading: '7. Propriété et réversibilité',
      body: [
        "Les données saisies par l'établissement lui appartiennent. À la fin du contrat, l'établissement peut exporter ses données ; elles sont ensuite supprimées dans un délai raisonnable.",
      ],
    },
    {
      heading: '8. Responsabilité',
      body: [
        "La responsabilité de l'éditeur est limitée dans les conditions prévues par l'offre souscrite et la loi applicable.",
      ],
    },
    {
      heading: '9. Résiliation',
      body: [
        "Les conditions de résiliation et de préavis sont précisées dans l'offre souscrite.",
      ],
    },
    {
      heading: '10. Droit applicable',
      body: [
        "Les présentes sont régies par le droit tunisien.",
      ],
    },
  ],
};

export const COOKIES: LegalDoc = {
  slug: 'cookies',
  title: 'Politique relative aux cookies',
  updatedAt: LAST_UPDATED,
  intro: [
    "Cette page explique l'usage des cookies et traceurs sur le site et l'application Klasso.",
  ],
  sections: [
    {
      heading: '1. Qu’est-ce qu’un cookie ?',
      body: [
        "Un cookie est un petit fichier déposé sur votre terminal lors de la visite d'un site. Il permet, selon sa finalité, d'assurer le fonctionnement du service ou de mesurer son audience.",
      ],
    },
    {
      heading: '2. Cookies strictement nécessaires',
      body: [
        "Klasso utilise des cookies indispensables au fonctionnement : authentification et maintien de session (jeton de rafraîchissement sécurisé), préférence de langue, sécurité. Ces cookies ne requièrent pas de consentement car ils sont nécessaires à la fourniture du service que vous demandez.",
      ],
    },
    {
      heading: '3. Mesure d’audience et autres traceurs',
      body: [
        "Klasso n'utilise ni cookie publicitaire, ni outil de mesure d'audience.",
      ],
    },
    {
      heading: '4. Effacer ou bloquer les cookies',
      body: [
        "Tous les cookies utilisés étant nécessaires, aucun consentement ne vous est demandé : un bandeau vous en informe lors de votre première visite. Vous pouvez les effacer ou les bloquer dans les réglages de votre navigateur ; il ne sera alors plus possible de vous connecter.",
      ],
    },
    {
      heading: '5. Contact',
      body: [`Pour toute question relative aux cookies : ${CONTACT_EMAIL}.`],
    },
  ],
};

export const LEGAL_DOCS: Record<LegalDoc['slug'], LegalDoc> = {
  privacy: PRIVACY,
  terms: TERMS,
  'legal-notice': LEGAL_NOTICE,
  cookies: COOKIES,
};
