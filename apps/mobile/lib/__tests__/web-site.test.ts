import { siteUrl } from '../web-site';

describe('siteUrl', () => {
  it.each([
    ['https://api.klasso.tn', 'https://klasso.tn/ar/forgot-password'],
    ['https://api-preprod.klasso.tn', 'https://preprod.klasso.tn/ar/forgot-password'],
    ['http://localhost:4000', 'http://localhost:3000/ar/forgot-password'],
    ['http://192.168.1.20:4000', 'http://192.168.1.20:3000/ar/forgot-password'],
  ])('is the site that goes with the API at %s', (api, site) => {
    expect(siteUrl('/forgot-password', 'ar', api)).toBe(site);
  });
});
