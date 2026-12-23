import { API_BASE_URL } from '@/lib/api/client';

/**
 * A page of the public site, in the language of the app. Each environment has
 * its site next to its API: `api.` or `api-preprod.` for one, nothing or
 * `preprod.` for the other; ports 4000 and 3000 on a developer's computer.
 */
export function siteUrl(path: string, language: string, apiUrl: string = API_BASE_URL): string {
  const site = apiUrl
    .replace('//api.', '//')
    .replace('//api-', '//')
    .replace(/:4000$/, ':3000');
  return `${site}/${language}${path}`;
}
