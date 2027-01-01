import type { NoticeCatalogue } from './catalogue';

const SEVERITY = { MINOR: 'minor', MAJOR: 'serious', SUSPENSION: 'suspension' };

export const en: NoticeCatalogue = {
  message: ({ sender }) => ({
    title: `New message from ${sender}`,
    body: `${sender} sent you a new message.`,
    action: 'Read the message',
  }),
  announcement: ({ title }) => ({
    title: `Announcement: ${title}`,
    body: `A new announcement has been published: “${title}”.`,
    action: 'Read the announcement',
  }),
  grade: ({ student, course, period, isCorrection }) => {
    const term = period ? ` (${period})` : '';
    const action = 'See the marks';
    if (isCorrection) {
      return {
        title: `Mark changed: ${course}`,
        body: `${student}'s mark in ${course} has been changed${term}.`,
        action,
      };
    }
    return {
      title: `New mark: ${course}`,
      body: `A new mark in ${course} has been published for ${student}${term}.`,
      action,
    };
  },
  absence: ({ student, day, isExcused }, format) => ({
    title: `${student} was marked absent`,
    body: `${student} was marked absent on ${format.day(day)} (${isExcused ? 'excused' : 'not excused'}).`,
    action: 'See the absences',
  }),
  'late-arrival': ({ student, day }, format) => ({
    title: `${student} was marked late`,
    body: `${student} was marked late on ${format.day(day)}.`,
    action: 'See the absences',
  }),
  'attendance-correction': ({ student, day, was, is }, format) => {
    const action = 'See the absences';
    if (was === 'late') {
      return {
        title: `Late arrival cancelled: ${student}`,
        body: `The late arrival reported for ${format.day(day)} is cancelled: ${student} was on time.`,
        action,
      };
    }
    return {
      title: `Absence cancelled: ${student}`,
      body: `The absence reported for ${format.day(day)} is cancelled: ${student} was ${is === 'late' ? 'only late' : 'there'}.`,
      action,
    };
  },
  invoice: ({ student, amount, currency }, format) => ({
    title: 'New invoice',
    body: `A new invoice of ${format.money(amount, currency)} has been issued for ${student}.`,
    action: 'See the invoice',
  }),
  invoices: ({ student, count, total, currency, firstDay, lastDay }, format) => ({
    title: 'New invoices',
    body:
      `${count} invoices have been issued for ${student}, ${format.money(total, currency)} in total. ` +
      `They are due from ${format.day(firstDay)} to ${format.day(lastDay)}.`,
    action: 'See my invoices',
  }),
  'payment-reminder': ({ student, total, currency, dues }, format) => {
    const title = 'Payment reminder';
    const left = `There is ${format.money(total, currency)} left to pay for ${student}.`;
    const details = dues.map(({ fee, instalment, amount, dueDay }) => {
      const money = dues.length > 1 ? `: ${format.money(amount, currency)}` : '';
      return `${fee} (${instalment})${money}, due on ${format.day(dueDay)}.`;
    });
    return {
      title,
      body: [left, ...details].join(' '),
      action: 'See my invoices',
      discreet: { title, body: left },
    };
  },
  observation: ({ title }) => ({
    title: 'New observation',
    body: title,
    action: 'Read the observation',
    discreet: { title: 'New observation', body: 'Open Klasso to read it.' },
  }),
  'activity-report': ({ activity, title }) => ({
    title: `Report: ${activity}`,
    body: title,
    action: 'Read the report',
  }),
  appointment: ({ event, other, student, reason, at }, format) => {
    const action = 'See my appointments';
    if (event === 'confirmed') {
      return {
        title: 'Appointment confirmed',
        body: `Your appointment with ${other} is confirmed: ${format.moment(at)}.`,
        action,
      };
    }
    if (event === 'cancelled') {
      return {
        title: 'Appointment cancelled',
        body: `The appointment with ${other} is cancelled: ${format.moment(at)}.`,
        action,
      };
    }
    return {
      title: 'New appointment request',
      body: `${other} asks for an appointment${student ? ` about ${student}` : ''}: ${format.moment(at)}.${reason ? ` Reason: ${reason}.` : ''}`,
      action,
    };
  },
  discipline: ({ student, severity }) => ({
    title: `Behaviour incident — ${student}`,
    body: `A behaviour incident (${SEVERITY[severity]}) has been recorded for ${student}.`,
    action: 'See the incident',
    discreet: {
      title: `A message from the school about ${student}`,
      body: 'Open Klasso to read it.',
    },
  }),
  infirmary: ({ student, outcome }) => {
    const action = 'See the details';
    const body = 'Open Klasso to know more.';
    if (outcome === 'EMERGENCY') {
      return {
        title: `Infirmary emergency — ${student}`,
        body: `The infirmary is taking care of ${student} in an emergency. Contact the school right away.`,
        action,
        discreet: { title: `Urgent: contact the school about ${student}`, body },
      };
    }
    return {
      title: `Visit to the infirmary — ${student}`,
      body: `After a visit to the infirmary, ${student} needs to go home. Please contact the school.`,
      action,
      discreet: { title: `Please contact the school about ${student}`, body },
    };
  },
  journal: ({ student, day }, format) => ({
    title: `${student}'s day`,
    body: `The journal of ${format.day(day)} is ready for ${student}.`,
    action: 'Read the journal',
  }),
  leave: ({ firstDay, lastDay, ...leave }, format) => {
    const isOneDay = firstDay.getTime() === lastDay.getTime();
    const days = isOneDay
      ? `on ${format.day(firstDay)}`
      : `from ${format.day(firstDay)} to ${format.day(lastDay)}`;
    const action = 'See my leave';
    switch (leave.event) {
      case 'requested':
        return {
          title: 'Leave request',
          body: `${leave.employee}, ${days}.`,
          action: 'See the requests',
        };
      case 'approved':
        return { title: 'Leave approved', body: `Your leave ${days} is approved.`, action };
      case 'refused': {
        const title = 'Leave refused';
        const body = `Your leave ${days} is refused.`;
        return {
          title,
          body: `${body} Reason: ${leave.reason}`,
          action,
          discreet: { title, body: `${body} Open Klasso to read the reason.` },
        };
      }
      case 'withdrawn':
        return {
          title: 'Leave request withdrawn',
          body: `${leave.employee} has withdrawn their leave request ${days}.`,
          action: 'See the requests',
        };
      case 'request-cancelled':
        return {
          title: 'Leave request cancelled',
          body: `The school management has cancelled your leave request ${days}.`,
          action,
        };
      case 'cancelled':
        return {
          title: 'Leave cancelled',
          body: `The school management has cancelled your leave ${days}.`,
          action,
        };
    }
  },
  payslip: ({ month: period, event }, format) => {
    const action = 'See my payslips';
    const month = format.month(period);
    if (event === 'cancelled') {
      return {
        title: 'Payslip cancelled',
        body: `The school management has cancelled your payslip for ${month}: please stop using it.`,
        action,
      };
    }
    return {
      title: 'New payslip',
      body: `Your payslip for ${month} is available.`,
      action,
    };
  },
  'staff-account-closed': ({ employee, hasRunningContract }) => ({
    title: 'A staff member has deleted their account',
    body: hasRunningContract
      ? `${employee} has deleted their Klasso account. Their contract is still running: if it is over, give it an end date.`
      : `${employee} has deleted their Klasso account.`,
    action: 'See the contracts',
  }),
};
