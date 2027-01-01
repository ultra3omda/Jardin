import type { NoticeCatalogue } from './catalogue';

const SEVERITY = { MINOR: 'leve', MAJOR: 'grave', SUSPENSION: 'expulsión temporal' };

export const es: NoticeCatalogue = {
  message: ({ sender }) => ({
    title: `Nuevo mensaje de ${sender}`,
    body: `${sender} te ha enviado un nuevo mensaje.`,
    action: 'Leer el mensaje',
  }),
  announcement: ({ title }) => ({
    title: `Aviso: ${title}`,
    body: `Se ha publicado un nuevo aviso: «${title}».`,
    action: 'Leer el aviso',
  }),
  grade: ({ student, course, period, isCorrection }) => {
    const term = period ? ` (${period})` : '';
    const action = 'Ver las notas';
    if (isCorrection) {
      return {
        title: `Nota modificada: ${course}`,
        body: `La nota de ${student} en ${course} se ha modificado${term}.`,
        action,
      };
    }
    return {
      title: `Nueva nota: ${course}`,
      body: `Se ha publicado una nueva nota de ${course} para ${student}${term}.`,
      action,
    };
  },
  absence: ({ student, day, isExcused }, format) => ({
    title: `Ausencia de ${student}`,
    body: `Se ha registrado una ausencia ${isExcused ? 'justificada' : 'no justificada'} de ${student} el ${format.day(day)}.`,
    action: 'Ver las ausencias',
  }),
  'late-arrival': ({ student, day }, format) => ({
    title: `Retraso de ${student}`,
    body: `Se ha registrado un retraso de ${student} el ${format.day(day)}.`,
    action: 'Ver las ausencias',
  }),
  'attendance-correction': ({ student, day, was, is }, format) => {
    const action = 'Ver las ausencias';
    if (was === 'late') {
      return {
        title: `Retraso anulado: ${student}`,
        body: `El retraso registrado el ${format.day(day)} queda anulado: ${student} llegó a tiempo.`,
        action,
      };
    }
    return {
      title: `Ausencia anulada: ${student}`,
      body: `La ausencia registrada el ${format.day(day)} queda anulada: ${student} ${is === 'late' ? 'solo llegó con retraso' : 'sí estaba'}.`,
      action,
    };
  },
  invoice: ({ student, amount, currency }, format) => ({
    title: 'Nueva factura',
    body: `Se ha emitido una nueva factura de ${format.money(amount, currency)} para ${student}.`,
    action: 'Ver la factura',
  }),
  invoices: ({ student, count, total, currency, firstDay, lastDay }, format) => ({
    title: 'Nuevas facturas',
    body:
      `Se han emitido ${count} facturas para ${student}, por un total de ${format.money(total, currency)}. ` +
      `Vencen entre el ${format.day(firstDay)} y el ${format.day(lastDay)}.`,
    action: 'Ver mis facturas',
  }),
  'payment-reminder': ({ student, total, currency, dues }, format) => {
    const title = 'Recordatorio de pago';
    const left = `Importe pendiente de pago de ${student}: ${format.money(total, currency)}.`;
    const details = dues.map(({ fee, instalment, amount, dueDay }) => {
      const money = dues.length > 1 ? `: ${format.money(amount, currency)}` : '';
      return `${fee} (${instalment})${money}, con vencimiento el ${format.day(dueDay)}.`;
    });
    return {
      title,
      body: [left, ...details].join(' '),
      action: 'Ver mis facturas',
      discreet: { title, body: left },
    };
  },
  observation: ({ title }) => ({
    title: 'Nueva observación',
    body: title,
    action: 'Leer la observación',
    discreet: { title: 'Nueva observación', body: 'Abre Klasso para leerla.' },
  }),
  'activity-report': ({ activity, title }) => ({
    title: `Informe: ${activity}`,
    body: title,
    action: 'Leer el informe',
  }),
  appointment: ({ event, other, student, reason, at }, format) => {
    const action = 'Ver mis citas';
    if (event === 'confirmed') {
      return {
        title: 'Cita confirmada',
        body: `Tu cita con ${other} está confirmada: ${format.moment(at)}.`,
        action,
      };
    }
    if (event === 'cancelled') {
      return {
        title: 'Cita cancelada',
        body: `La cita con ${other} queda cancelada: ${format.moment(at)}.`,
        action,
      };
    }
    return {
      title: 'Nueva solicitud de cita',
      body: `${other} solicita una cita${student ? ` sobre ${student}` : ''}: ${format.moment(at)}.${reason ? ` Motivo: ${reason}.` : ''}`,
      action,
    };
  },
  discipline: ({ student, severity }) => ({
    title: `Incidente de disciplina: ${student}`,
    body: `Se ha registrado un incidente de disciplina (${SEVERITY[severity]}) de ${student}.`,
    action: 'Ver el incidente',
    discreet: {
      title: `Un mensaje del centro sobre ${student}`,
      body: 'Abre Klasso para leerlo.',
    },
  }),
  infirmary: ({ student, outcome }) => {
    const action = 'Ver los detalles';
    const body = 'Abre Klasso para saber más.';
    if (outcome === 'EMERGENCY') {
      return {
        title: `Urgencia en la enfermería: ${student}`,
        body: `La enfermería atiende a ${student} de urgencia. Contacta con el centro cuanto antes.`,
        action,
        discreet: { title: `Urgente: contacta con el centro sobre ${student}`, body },
      };
    }
    return {
      title: `Visita a la enfermería: ${student}`,
      body: `Tras pasar por la enfermería, ${student} tiene que volver a casa. Contacta con el centro.`,
      action,
      discreet: { title: `Contacta con el centro sobre ${student}`, body },
    };
  },
  journal: ({ student, day }, format) => ({
    title: `El día de ${student}`,
    body: `El diario del ${format.day(day)} está listo para ${student}.`,
    action: 'Leer el diario',
  }),
  leave: ({ firstDay, lastDay, ...leave }, format) => {
    const isOneDay = firstDay.getTime() === lastDay.getTime();
    const days = `del ${format.day(firstDay)}${isOneDay ? '' : ` al ${format.day(lastDay)}`}`;
    const action = 'Ver mis permisos';
    switch (leave.event) {
      case 'requested':
        return {
          title: 'Solicitud de permiso',
          body: `${leave.employee}, ${days}.`,
          action: 'Ver las solicitudes',
        };
      case 'approved':
        return { title: 'Permiso aprobado', body: `Tu permiso ${days} está aprobado.`, action };
      case 'refused': {
        const title = 'Permiso rechazado';
        const body = `Tu permiso ${days} ha sido rechazado.`;
        return {
          title,
          body: `${body} Motivo: ${leave.reason}`,
          action,
          discreet: { title, body: `${body} Abre Klasso para leer el motivo.` },
        };
      }
      case 'withdrawn':
        return {
          title: 'Solicitud de permiso retirada',
          body: `${leave.employee} retira su solicitud de permiso ${days}.`,
          action: 'Ver las solicitudes',
        };
      case 'request-cancelled':
        return {
          title: 'Solicitud de permiso anulada',
          body: `La dirección ha anulado tu solicitud de permiso ${days}.`,
          action,
        };
      case 'cancelled':
        return {
          title: 'Permiso anulado',
          body: `La dirección ha anulado tu permiso ${days}.`,
          action,
        };
    }
  },
  payslip: ({ month: period, event }, format) => {
    const action = 'Ver mis nóminas';
    const month = format.month(period);
    if (event === 'cancelled') {
      return {
        title: 'Nómina anulada',
        body: `La dirección ha anulado tu nómina de ${month}: no la utilices más.`,
        action,
      };
    }
    return {
      title: 'Nueva nómina',
      body: `Tu nómina de ${month} está disponible.`,
      action,
    };
  },
  'staff-account-closed': ({ employee, hasRunningContract }) => ({
    title: 'Un miembro del personal ha eliminado su cuenta',
    body: hasRunningContract
      ? `${employee} ha eliminado su cuenta de Klasso. Su contrato sigue en vigor: si ha terminado, ponle una fecha de fin.`
      : `${employee} ha eliminado su cuenta de Klasso.`,
    action: 'Ver los contratos',
  }),
};
