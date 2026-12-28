/** Pure helpers for the popup. They touch no browser API, so the tests can run them in Node. */

/**
 * The host name of a website, or null for anything else, such as a settings page or a local file.
 * @param {string | undefined} address
 */
export function websiteHost(address) {
  if (!address || !URL.canParse(address)) return null;
  const { protocol, hostname } = new URL(address);
  if (protocol !== 'https:' && protocol !== 'http:') return null;
  return hostname.replace(/^www\.|\.$/g, '') || null;
}

/**
 * Finds the service that a website belongs to. Only whole parts of a name count, so
 * "netflix.com.example.org" and "notnetflix.com" are not Netflix.
 *
 * The longest site wins: aws.amazon.com is not the shop. When two services share a site, the one
 * that lists it earlier wins: xbox.com is Xbox first, and Microsoft third.
 * @param {string} host
 * @param {readonly { id: string, sites: readonly string[] }[]} services
 * @returns {string | null}
 */
export function findService(host, services) {
  let best = { id: /** @type {string | null} */ (null), length: 0, position: 0 };
  for (const { id, sites } of services) {
    for (const [position, site] of sites.entries()) {
      if (host !== site && !host.endsWith(`.${site}`)) continue;
      const isBetter =
        site.length > best.length || (site.length === best.length && position < best.position);
      if (isBetter) best = { id, length: site.length, position };
    }
  }
  return best.id;
}
