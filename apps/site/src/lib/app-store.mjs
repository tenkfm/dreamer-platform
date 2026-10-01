/**
 * The App Store link, shared by the pages (src/lib/site.ts) and the Markdown
 * plugin in astro.config.mjs - plain JS so the config can load it without a
 * TypeScript loader.
 */
export const APP_STORE_ID = '6817921054';
export const APP_STORE_URL = `https://apps.apple.com/app/id${APP_STORE_ID}`;
/**
 * App Store Connect campaign provider token (App Analytics -> Campaigns). With
 * it, the ct= tag on each link shows which page brought an install; empty until
 * Tony copies it from App Store Connect.
 */
export const APP_STORE_PROVIDER_TOKEN = '';

/**
 * The App Store link, tagged with the page that sends the visitor (ct is at most 40 characters).
 * @param {string} [campaign]
 */
export function appStoreLink(campaign) {
  if (!campaign) return APP_STORE_URL;
  const params = new URLSearchParams();
  if (APP_STORE_PROVIDER_TOKEN) params.set('pt', APP_STORE_PROVIDER_TOKEN);
  params.set('ct', campaign.slice(0, 40));
  return `${APP_STORE_URL}?${params}`;
}
