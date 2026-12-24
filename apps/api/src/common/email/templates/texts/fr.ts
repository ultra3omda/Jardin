import { daysIn, type AccountMailTexts } from './account-mail-texts';

const inDays = daysIn('fr-FR');

export const fr: AccountMailTexts = {
  greeting: (firstName) => (firstName ? `Bonjour ${firstName},` : 'Bonjour,'),
  copyLink: 'Le bouton ne répond pas ? Copiez ce lien dans votre navigateur :',
  footer: (sender) =>
    `Cet email a été envoyé automatiquement par ${sender}. Si vous n'êtes pas à l'origine de cette demande, vous pouvez l'ignorer.`,
  verification: (sender) => ({
    subject: `Confirmez votre adresse email — ${sender}`,
    preview: `Confirmez votre adresse email pour activer votre compte ${sender}`,
    intro: `Bienvenue sur ${sender}. Pour activer votre compte et vous connecter, cliquez sur le bouton ci-dessous. Ce lien expire dans 48 heures.`,
    button: 'Confirmer mon email',
  }),
  passwordReset: (sender) => ({
    subject: `Réinitialisation de votre mot de passe — ${sender}`,
    preview: `Réinitialisation de votre mot de passe ${sender}`,
    intro:
      'Vous avez demandé à réinitialiser votre mot de passe. Cliquez sur le bouton ci-dessous pour en choisir un nouveau. Ce lien expire dans 24 heures.',
    button: 'Réinitialiser mon mot de passe',
    notYou:
      "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre mot de passe actuel reste valide. Toutes vos sessions ouvertes seront déconnectées au prochain changement de mot de passe.",
  }),
  welcome: (school, days) => ({
    subject: `${school} vous a ouvert un compte`,
    preview: `${school} vous a ouvert un compte`,
    intro: `${school} vous a ouvert un compte sur Klasso. Choisissez votre mot de passe pour y accéder. Ce lien vous est personnel, ne fonctionne qu'une fois et expire dans ${inDays(days)}.`,
    button: 'Choisir mon mot de passe',
    signIn: 'Vous vous connecterez ensuite avec cette adresse e-mail, sur la page de votre école :',
    help: "Si l'école vous a remis un mot de passe provisoire, il fonctionne aussi sur cette page. Si le lien a expiré, utilisez « Mot de passe oublié ».",
  }),
  dataExport: (sender, until) => ({
    subject: `Votre export de données ${sender} est prêt`,
    preview: `Votre export de données ${sender} est prêt`,
    intro: `Votre export de données personnelles (RGPD) est prêt. Cliquez sur le bouton ci-dessous pour le télécharger. Le lien est valable jusqu'au ${until}.`,
    button: 'Télécharger mes données',
    content: `Le fichier ZIP contient les informations de votre compte ${sender} : votre profil, vos connexions et votre journal d'activité.`,
  }),
  invitation: (inviter, school, days) => {
    const link = `Ce lien vous est personnel, ne fonctionne qu'une fois et expire dans ${inDays(days)}.`;
    if (!school) {
      return {
        subject: 'Bienvenue sur Klasso',
        preview: 'Vous êtes invité(e) à ouvrir votre établissement sur Klasso',
        intro: `${inviter} vous invite à ouvrir votre établissement sur Klasso. Cliquez sur le bouton ci-dessous pour finaliser votre inscription. ${link}`,
        button: 'Créer mon compte',
      };
    }
    return {
      subject: `Rejoignez ${school} sur Klasso`,
      preview: "L'espace de votre établissement est prêt",
      intro: `${inviter} vous invite à diriger ${school} sur Klasso. L'espace de votre établissement est déjà créé : il ne vous reste qu'à indiquer votre nom et à choisir un mot de passe. ${link}`,
      button: `Rejoindre ${school}`,
    };
  },
};
