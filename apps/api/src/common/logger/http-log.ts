import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Options } from 'pino-http';

import { requestLog, responseLog } from './request-log';

/** Asked by Docker every fifteen seconds. */
const HEALTH_PATH = '/health';

const HIDDEN = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.body.password',
  'req.body.currentPassword',
  'req.body.newPassword',
  'req.body.passwordHash',
  'req.body.refreshToken',
  'req.body.token',
  // Credentials / tokens anywhere in the tree.
  '*.password',
  '*.passwordHash',
  '*.refreshToken',
  '*.accessToken',
  '*.token',
  '*.tokenHash',
  // Sensitive domain PII — never belongs in logs (RGPD + santé).
  // Health: medical free-text, allergies, conditions, treatments.
  '*.medicalNotes',
  '*.allergies',
  '*.medicalConditions',
  '*.medications',
  '*.treatment',
  '*.diagnosis',
  // Payroll / finance amounts tied to a person.
  '*.baseSalary',
  '*.salary',
  '*.netSalary',
  '*.grossSalary',
  // What the law asks of each employee.
  '*.idCardNumber',
  '*.cnssNumber',
  '*.insuredName',
  '*.birthDate',
  '*.rib',
  // Notification payloads can carry any of the above.
  '*.data',
];

const READABLE_ON_A_TERMINAL = {
  target: 'pino-pretty',
  options: {
    singleLine: true,
    translateTime: 'SYS:HH:MM:ss.l',
    ignore: 'pid,hostname,req.headers,res.headers',
  },
};

/** What is written about a request, once it is answered. */
export function httpLog(isProduction: boolean): Options {
  return {
    level: isProduction ? 'info' : 'debug',
    genReqId: ({ headers }: IncomingMessage) => {
      const given = headers['x-request-id'];
      return typeof given === 'string' && given.length > 0 ? given : randomUUID();
    },
    serializers: { req: requestLog, res: responseLog },
    redact: {
      paths: HIDDEN,
      censor: '***REDACTED***',
      // Don't crash logging if a redact path doesn't resolve.
      remove: false,
    },
    transport: isProduction ? undefined : READABLE_ON_A_TERMINAL,
    customLogLevel: (req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      // The log has a limited size: these lines would push all the others out. A check that
      // Docker gave up on is still written: it is all that a frozen API leaves behind.
      if (req.url === HEALTH_PATH && res.writableEnded) return 'silent';
      return 'info';
    },
  };
}
