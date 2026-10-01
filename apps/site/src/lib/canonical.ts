/**
 * The one public URL of a page. The build writes files (`snakes.html`,
 * `index.html`) and Caddy serves them without the extension - the canonical
 * must be that clean address, never one that redirects.
 */
export function canonicalPath(pathname: string): string {
  const clean = pathname
    .replace(/\.html$/, '')
    .replace(/(^|\/)index$/, '/')
    .replace(/(.)\/+$/, '$1');
  return clean || '/';
}
