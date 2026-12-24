/** A path with its query string, without the parameters that are empty. */
export function withQuery(
  path: string,
  params: Record<string, string | number | undefined>,
): string {
  const given = Object.entries(params).flatMap(([name, value]) =>
    value === undefined || value === '' ? [] : [[name, String(value)]],
  );
  return given.length > 0 ? `${path}?${new URLSearchParams(given)}` : path;
}
