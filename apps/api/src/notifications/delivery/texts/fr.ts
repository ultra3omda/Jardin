import { ofName } from '@ecole-saas/shared';

import type { NoticeCatalogue } from './catalogue';

const SEVERITY = { MINOR: 'mineur', MAJOR: 'majeur', SUSPENSION: 'suspension' };
/** Avril, août and octobre. */
const STARTS_WITH_A_VOWEL = /^[ao]/;

export const fr: NoticeCatalogue = {
  message: ({ sender }) => ({
    title: `Nouveau message ${ofName(sender)}`,
    body: `${sender} vous a envoyé un nouveau message.`,
    action: 'Lire le message',
  }),
  announcement: ({ title }) => ({
    title: `Annonce : ${title}`,
    body: `Une nouvelle annonce a été publiée : « ${title} ».`,
    action: "Lire l'annonce",
  }),
  grade: ({ student, course, period, isCorrection }) => {
    const term = period ? ` (${period})` : '';
    const action = 'Voir les notes';
    if (isCorrection) {
      return {
        title: `Note modifiée : ${course}`,
        body: `La note ${ofName(student)} en ${course} a été modifiée${term}.`,
        action,
      };
    }
    return {
      title: `Nouvelle note : ${course}`,
      body: `Une nouvelle note en ${course} a été publiée pour ${student}${term}.`,
      action,
    };
  },
  absence: ({ student, day, isExcused }, format) => ({
    title: `Absence signalée pour ${student}`,
    body: `Une absence ${isExcused ? 'justifiée' : 'non justifiée'} a été enregistrée pour ${student} le ${format.day(day)}.`,
    action: 'Voir les absences',
  }),
  'late-arrival': ({ student, day }, format) => ({
    title: `Retard signalé pour ${student}`,
    body: `Un retard a été enregistré pour ${student} le ${format.day(day)}.`,
    action: 'Voir les absences',
  }),
  'attendance-correction': ({ student, day, was, is }, format) => {
    const action = 'Voir les absences';
    if (was === 'late') {
      return {
        title: `Retard annulé pour ${student}`,
        body: `Le retard signalé pour le ${format.day(day)} est annulé : ${student} était à l'heure.`,
        action,
      };
    }
    return {
      title: `Absence annulée pour ${student}`,
      body: `L'absence signalée pour le ${format.day(day)} est annulée : ${student} ${is === 'late' ? 'avait seulement du retard' : 'était bien là'}.`,
      action,
    };
  },
  invoice: ({ student, amount, currency }, format) => ({
    title: 'Nouvelle facture',
    body: `Une nouvelle facture d'un montant de ${format.money(amount, currency)} a été émise pour ${student}.`,
    action: 'Voir la facture',
  }),
  invoices: ({ student, count, total, currency, firstDay, lastDay }, format) => ({
    title: 'Nouvelles factures',
    body:
      `${count} factures ont été émises pour ${student}, pour un total de ${format.money(total, currency)}. ` +
      `Échéances du ${format.day(firstDay)} au ${format.day(lastDay)}.`,
    action: 'Voir mes factures',
  }),
  'payment-reminder': ({ student, total, currency, dues }, format) => {
    const title = 'Rappel de paiement';
    const left = `Il reste ${format.money(total, currency)} à régler pour ${student}.`;
    const details = dues.map(({ fee, instalment, amount, dueDay }) => {
      const money = dues.length > 1 ? ` : ${format.money(amount, currency)}` : '';
      return `${fee} (${instalment})${money}, échéance du ${format.day(dueDay)}.`;
    });
    return {
      title,
      body: [left, ...details].join(' '),
      action: 'Voir mes factures',
      discreet: { title, body: left },
    };
  },
  observation: ({ title }) => ({
    title: 'Nouvelle observation',
    body: title,
    action: "Lire l'observation",
    discreet: { title: 'Nouvelle observation', body: 'Ouvrez Klasso pour la lire.' },
  }),
  'activity-report': ({ activity, title }) => ({
    title: `Rapport : ${activity}`,
    body: title,
    action: 'Lire le rapport',
  }),
  appointment: ({ event, other, student, reason, at }, format) => {
    const action = 'Voir mes rendez-vous';
    if (event === 'confirmed') {
      return {
        title: 'Rendez-vous confirmé',
        body: `Votre rendez-vous avec ${other} est confirmé : ${format.moment(at)}.`,
        action,
      };
    }
    if (event === 'cancelled') {
      return {
        title: 'Rendez-vous annulé',
        body: `Le rendez-vous avec ${other} est annulé : ${format.moment(at)}.`,
        action,
      };
    }
    return {
      title: 'Nouvelle demande de rendez-vous',
      body: `${other} demande un rendez-vous${student ? ` au sujet ${ofName(student)}` : ''} : ${format.moment(at)}.${reason ? ` Motif : ${reason}.` : ''}`,
      action,
    };
  },
  discipline: ({ student, severity }) => ({
    title: `Incident de discipline — ${student}`,
    body: `Un incident de discipline (${SEVERITY[severity]}) a été enregistré pour ${student}.`,
    action: "Voir l'incident",
    discreet: {
      title: `Un message de l'école au sujet ${ofName(student)}`,
      body: 'Ouvrez Klasso pour le lire.',
    },
  }),
  infirmary: ({ student, outcome }) => {
    const action = 'Voir le détail';
    const body = 'Ouvrez Klasso pour en savoir plus.';
    if (outcome === 'EMERGENCY') {
      return {
        title: `Urgence infirmerie — ${student}`,
        body: `L'infirmerie prend en charge ${student} en urgence. Contactez l'école sans attendre.`,
        action,
        discreet: { title: `Urgent : contactez l'école au sujet ${ofName(student)}`, body },
      };
    }
    return {
      title: `Passage à l'infirmerie — ${student}`,
      body: `Après un passage à l'infirmerie, ${student} doit rentrer à la maison. Contactez l'école.`,
      action,
      discreet: { title: `Merci de contacter l'école au sujet ${ofName(student)}`, body },
    };
  },
  journal: ({ student, day }, format) => ({
    title: `La journée ${ofName(student)}`,
    body: `Le journal du ${format.day(day)} est prêt pour ${student}.`,
    action: 'Lire le journal',
  }),
  leave: ({ firstDay, lastDay, ...leave }, format) => {
    const isOneDay = firstDay.getTime() === lastDay.getTime();
    const days = `du ${format.day(firstDay)}${isOneDay ? '' : ` au ${format.day(lastDay)}`}`;
    const action = 'Voir mes congés';
    switch (leave.event) {
      case 'requested':
        return {
          title: 'Demande de congé',
          body: `${leave.employee}, ${days}.`,
          action: 'Voir les demandes',
        };
      case 'approved':
        return { title: 'Congé approuvé', body: `Votre congé ${days} est approuvé.`, action };
      case 'refused': {
        const title = 'Congé refusé';
        const body = `Votre congé ${days} est refusé.`;
        return {
          title,
          body: `${body} Motif : ${leave.reason}`,
          action,
          discreet: { title, body: `${body} Ouvrez Klasso pour lire le motif.` },
        };
      }
      case 'withdrawn':
        return {
          title: 'Demande de congé retirée',
          body: `${leave.employee} retire sa demande de congé ${days}.`,
          action: 'Voir les demandes',
        };
      case 'request-cancelled':
        return {
          title: 'Demande de congé annulée',
          body: `La direction a annulé votre demande de congé ${days}.`,
          action,
        };
      case 'cancelled':
        return {
          title: 'Congé annulé',
          body: `La direction a annulé votre congé ${days}.`,
          action,
        };
    }
  },
  payslip: ({ month: period, event }, format) => {
    const action = 'Voir mes fiches de paie';
    const month = format.month(period);
    const ofMonth = STARTS_WITH_A_VOWEL.test(month) ? `d'${month}` : `de ${month}`;
    if (event === 'cancelled') {
      return {
        title: 'Fiche de paie annulée',
        body: `La direction a annulé votre fiche de paie ${ofMonth} : ne l'utilisez plus.`,
        action,
      };
    }
    return {
      title: 'Nouvelle fiche de paie',
      body: `Votre fiche de paie ${ofMonth} est disponible.`,
      action,
    };
  },
  'staff-account-closed': ({ employee, hasRunningContract }) => ({
    title: 'Un membre du personnel a supprimé son compte',
    body: hasRunningContract
      ? `${employee} a supprimé son compte Klasso. Son contrat court toujours : s'il est terminé, donnez-lui une date de fin.`
      : `${employee} a supprimé son compte Klasso.`,
    action: 'Voir les contrats',
  }),
};
