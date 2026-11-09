export type DbOptions = {
  /** Connections in the pool. Default 1: one per serverless instance (what the website wants). */
  max?: number;
  /** Seconds to wait for a connection (and its handshake) before failing. Library default: 30. */
  connectTimeoutSeconds?: number;
  /** Seconds an idle connection may sit before it is closed. Library default: never. */
  idleTimeoutSeconds?: number;
  /** Seconds after which a connection is retired and replaced. Library default: 30 to 60 minutes. */
  maxLifetimeSeconds?: number;
};

/**
 * The postgres-js options both apps use, in one pure place (no env, no server-only) so a test can
 * look at them. `prepare: false` is what the Supabase transaction pooler (port 6543) requires. The
 * three timeouts are only set when asked for, so the website keeps the library's defaults. A
 * password in the connection string is read URL-decoded by postgres-js itself.
 */
export function clientOptions({
  max = 1,
  connectTimeoutSeconds,
  idleTimeoutSeconds,
  maxLifetimeSeconds,
}: DbOptions = {}) {
  return {
    prepare: false,
    // Older transaction poolers cannot safely pipeline parameterized queries.
    max_pipeline: 1,
    max,
    // Reconnect quickly after a failed connect. The default backoff grows to 20s, and with a single
    // connection every later request on this instance would wait behind it.
    backoff: (attempt: number) => Math.min(0.05 * 2 ** attempt, 1),
    ...(connectTimeoutSeconds === undefined ? {} : { connect_timeout: connectTimeoutSeconds }),
    ...(idleTimeoutSeconds === undefined ? {} : { idle_timeout: idleTimeoutSeconds }),
    ...(maxLifetimeSeconds === undefined ? {} : { max_lifetime: maxLifetimeSeconds }),
  };
}
