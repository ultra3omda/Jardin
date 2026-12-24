/**
 * "There is none", for a route that answers JSON. Nest sends nothing at all for
 * `null`, and an empty body is not JSON: clients fail on it. It sends a text as
 * it is, and this one is the JSON value. Needs `@Header(...JSON_BODY)`.
 */
export const JSON_NULL = 'null';

export const JSON_BODY = ['Content-Type', 'application/json'] as const;
