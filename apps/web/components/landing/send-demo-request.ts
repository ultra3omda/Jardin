import type { DemoRequestFormValues } from '@/lib/validation/demo-request.schemas';

const ENDPOINT = '/api/public/demo-request';

/** Each one is a key of `landing.demoForm.errors`. */
export type DemoRequestFailure =
  | 'validation'
  | 'turnstile'
  | 'spam'
  | 'rateLimit'
  | 'network'
  | 'unavailable';

export interface DemoRequestReceipt {
  requestId: string | null;
  /** False when no confirmation e-mail left: the page must not announce one. */
  confirmationSent: boolean;
}

export type DemoRequestOutcome = { receipt: DemoRequestReceipt } | { failure: DemoRequestFailure };

interface DemoRequestInput extends DemoRequestFormValues {
  locale: string;
  /** Empty when no anti-spam key is configured. */
  turnstileToken: string;
}

export async function sendDemoRequest(input: DemoRequestInput): Promise<DemoRequestOutcome> {
  // An empty optional field means "not given": it is left out.
  const given = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== ''));
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Counted from the opening of the page: a slow start of the form never
      // makes a person look like a robot.
      body: JSON.stringify({ ...given, elapsedMs: Math.round(performance.now()) }),
    });
  } catch {
    return { failure: 'network' };
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) return { failure: failureOf(res.status, body?.code) };
  return {
    receipt: {
      requestId: typeof body?.requestId === 'string' ? body.requestId : null,
      confirmationSent: body?.confirmationSent === true,
    },
  };
}

function failureOf(status: number, code: unknown): DemoRequestFailure {
  if (status === 429) return 'rateLimit';
  if (code === 'TURNSTILE_FAILED') return 'turnstile';
  if (code === 'SPAM_SUSPECTED') return 'spam';
  return status === 400 ? 'validation' : 'unavailable';
}
