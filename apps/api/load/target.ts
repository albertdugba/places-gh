const PRODUCTION_DOMAIN = 'placesgh.dev';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function assertSafeTarget(base: string) {
  const { hostname } = new URL(base);

  if (hostname === PRODUCTION_DOMAIN || hostname.endsWith(`.${PRODUCTION_DOMAIN}`)) {
    throw new Error(`Refusing to load-test production (${hostname}).`);
  }

  if (!LOCAL_HOSTS.has(hostname) && process.env.LOAD_ALLOW_HOST !== hostname) {
    throw new Error(`${hostname} is not local. For a staging host you own, set LOAD_ALLOW_HOST=${hostname}.`);
  }
}
