import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Options } from 'pino-http';

import { requestLog, responseLog } from './request-log';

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

/** What is written about every request, once it is answered. */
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
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
  };
}
