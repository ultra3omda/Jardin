import { daysIn, type AccountMailTexts } from './account-mail-texts';

const inDays = daysIn('es-ES');

export const es: AccountMailTexts = {
  greeting: (firstName) => (firstName ? `Hola, ${firstName}:` : 'Hola:'),
  copyLink: '¿El botón no funciona? Copia este enlace en tu navegador:',
  footer: (sender) =>
    `${sender} ha enviado este correo automáticamente. Si no lo has pedido tú, puedes ignorarlo.`,
  verification: (sender) => ({
    subject: `Confirma tu correo electrónico — ${sender}`,
    preview: `Confirma tu correo electrónico para activar tu cuenta de ${sender}`,
    intro: `Te damos la bienvenida a ${sender}. Para activar tu cuenta e iniciar sesión, haz clic en el botón de abajo. Este enlace caduca en 48 horas.`,
    button: 'Confirmar mi correo',
  }),
  passwordReset: (sender) => ({
    subject: `Restablece tu contraseña — ${sender}`,
    preview: `Restablece tu contraseña de ${sender}`,
    intro:
      'Has pedido restablecer tu contraseña. Haz clic en el botón de abajo para elegir una nueva. Este enlace caduca en 24 horas.',
    button: 'Restablecer mi contraseña',
    notYou:
      'Si no lo has pedido tú, ignora este correo: tu contraseña actual sigue siendo válida. Todas tus sesiones abiertas se cerrarán la próxima vez que cambie la contraseña.',
  }),
  welcome: (school, days) => ({
    subject: `${school} te ha abierto una cuenta`,
    preview: `${school} te ha abierto una cuenta`,
    intro: `${school} te ha abierto una cuenta en Klasso. Elige tu contraseña para entrar. Este enlace es personal, solo funciona una vez y caduca en ${inDays(days)}.`,
    button: 'Elegir mi contraseña',
    signIn: 'Después iniciarás sesión con esta dirección de correo, en la página de tu escuela:',
    help: 'Si la escuela te ha dado una contraseña provisional, también funciona en esa página. Si el enlace ha caducado, pide otro desde ella.',
  }),
  dataExport: (sender, until) => ({
    subject: `Tu exportación de datos de ${sender} está lista`,
    preview: `Tu exportación de datos de ${sender} está lista`,
    intro: `La exportación de tus datos personales (RGPD) está lista. Haz clic en el botón de abajo para descargarla. El enlace es válido hasta el ${until}.`,
    button: 'Descargar mis datos',
    content: `El archivo ZIP contiene la información de tu cuenta de ${sender}: tu perfil, tus conexiones y tu registro de actividad.`,
  }),
  invitation: (inviter, school, days) => ({
    subject: school
      ? `Te damos la bienvenida a Klasso — dirige ${school}`
      : 'Te damos la bienvenida a Klasso',
    preview: school
      ? `Te invitan a dirigir ${school} en Klasso`
      : 'Te invitan a abrir tu escuela en Klasso',
    intro: `${inviter} te invita a ${school ? `dirigir ${school}` : 'abrir tu escuela'} en Klasso. Haz clic en el botón de abajo para completar tu registro. Este enlace caduca en ${inDays(days)}.`,
    button: 'Crear mi cuenta',
  }),
};
