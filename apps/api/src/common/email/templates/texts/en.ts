import { daysIn, type AccountMailTexts } from './account-mail-texts';

const inDays = daysIn('en-GB');

export const en: AccountMailTexts = {
  greeting: (firstName) => (firstName ? `Hello ${firstName},` : 'Hello,'),
  copyLink: 'Button not working? Copy this link into your browser:',
  footer: (sender) =>
    `This email was sent automatically by ${sender}. If you did not ask for it, you can ignore it.`,
  verification: (sender) => ({
    subject: `Confirm your email address — ${sender}`,
    preview: `Confirm your email address to activate your ${sender} account`,
    intro: `Welcome to ${sender}. To activate your account and sign in, click the button below. This link expires in 48 hours.`,
    button: 'Confirm my email',
  }),
  passwordReset: (sender) => ({
    subject: `Reset your password — ${sender}`,
    preview: `Reset your ${sender} password`,
    intro:
      'You asked to reset your password. Click the button below to choose a new one. This link expires in 24 hours.',
    button: 'Reset my password',
    notYou:
      'If you did not ask for this, ignore this email: your current password still works. All your open sessions will be signed out the next time the password changes.',
  }),
  welcome: (school, days) => ({
    subject: `${school} opened an account for you`,
    preview: `${school} opened an account for you`,
    intro: `${school} opened a Klasso account for you. Choose your password to use it. This link is yours alone, works only once and expires in ${inDays(days)}.`,
    button: 'Choose my password',
    signIn: 'You will then sign in with this email address, on the page of your school:',
    help: 'If the school gave you a temporary password, it works on that page too. If the link has expired, ask for a new one there.',
  }),
  dataExport: (sender, until) => ({
    subject: `Your ${sender} data export is ready`,
    preview: `Your ${sender} data export is ready`,
    intro: `The export of your personal data (GDPR) is ready. Click the button below to download it. The link is valid until ${until}.`,
    button: 'Download my data',
    content: `The ZIP file holds the information of your ${sender} account: your profile, your sign-ins and your activity log.`,
  }),
  invitation: (inviter, school, days) => {
    const link = `This link is yours alone, works only once and expires in ${inDays(days)}.`;
    if (!school) {
      return {
        subject: 'Welcome to Klasso',
        preview: 'You are invited to open your school on Klasso',
        intro: `${inviter} invites you to open your school on Klasso. Click the button below to complete your registration. ${link}`,
        button: 'Create my account',
      };
    }
    return {
      subject: `Join ${school} on Klasso`,
      preview: 'The space of your school is ready',
      intro: `${inviter} invites you to run ${school} on Klasso. The space of your school is already set up: all that is left is to give your name and choose a password. ${link}`,
      button: `Join ${school}`,
    };
  },
};
