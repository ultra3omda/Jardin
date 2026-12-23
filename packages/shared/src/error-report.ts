/**
 * What may leave Klasso in an error report.
 *
 * Reports go to an outside service. They tell where the code failed, never who
 * was using it nor about which pupil: no form, no cookie, no search, no secret
 * link, no visitor address, no database error quoting what was being written.
 */

type Fields = Record<string, unknown>;

/** Notes the library keeps for itself, and drops before it sends anything. */
const INTERNAL_NOTES = 'sdkProcessingMetadata';
const DATABASE_ERROR_PREFIX = 'PrismaClient';
const WITHHELD = 'Details withheld: they quote what was being written';

/** Noted for each request: the search, the headers and the visitor's address. */
const PRIVATE_FIELD =
  /query$|client_ip$|client\.address$|peer\.(?:ip|addr)$|^http\.(?:request|response)\.header\./;

const PRIVATE_TEXT: ReadonlyArray<readonly [RegExp, string]> = [
  // What follows the path of an address: a search, or the secret of a link.
  [/((?:https?:\/\/|\/)[^\s?#"'<>]{0,2000})[?#][^\s"'<>]*/g, '$1'],
  [/[\w.+-]{1,64}@[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi, '[email]'],
  [/\+\d{8,15}\b/g, '[phone]'],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]'],
  // How the element somebody clicked on is named: often after a person.
  [/\[(?:aria-label|title|alt|name)=".*?"\]/g, ''],
];

/** Meant for `beforeSend`, `beforeSendTransaction` and `beforeSendSpan` of every Sentry client. */
export function withoutPersonalData<T extends object>(report: T): T {
  const kept: Fields = {};
  for (const [name, value] of Object.entries(report)) {
    kept[name] = name === INTERNAL_NOTES ? value : partToKeep(name, value);
  }
  return kept as T;
}

function partToKeep(name: string, part: unknown): unknown {
  switch (name) {
    case 'request':
      return requestToKeep(part);
    case 'user':
      return pick(part, ['id']);
    case 'breadcrumbs':
      return clean(listOf(part).filter(({ category }) => category !== 'console'));
    case 'exception':
      return clean({ ...fieldsOf(part), values: listOf(fieldsOf(part).values).map(withholdQuote) });
    default:
      return clean(part);
  }
}

function requestToKeep(request: unknown): unknown {
  const headers = Object.entries(fieldsOf(fieldsOf(request).headers));
  const browser = headers.find(([name]) => name.toLowerCase() === 'user-agent')?.[1];
  return clean({
    ...pick(request, ['method', 'url']),
    ...(browser ? { headers: { 'User-Agent': browser } } : {}),
  });
}

function withholdQuote(error: Fields): Fields {
  const isFromDatabase = String(error.type).startsWith(DATABASE_ERROR_PREFIX);
  return isFromDatabase ? { ...error, value: WITHHELD } : error;
}

function clean(value: unknown): unknown {
  if (typeof value === 'string') {
    return PRIVATE_TEXT.reduce((text, [found, instead]) => text.replace(found, instead), value);
  }
  if (Array.isArray(value)) return value.map(clean);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([name]) => !PRIVATE_FIELD.test(name))
      .map(([name, field]) => [name, clean(field)]),
  );
}

function pick(value: unknown, names: string[]): Fields {
  return Object.fromEntries(
    Object.entries(fieldsOf(value)).filter(([name]) => names.includes(name)),
  );
}

function fieldsOf(value: unknown): Fields {
  return typeof value === 'object' && value !== null ? (value as Fields) : {};
}

function listOf(value: unknown): Fields[] {
  return Array.isArray(value) ? value.map(fieldsOf) : [];
}
