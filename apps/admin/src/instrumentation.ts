/**
 * Next.js calls this on the server for every error thrown while rendering a page, running an
 * action or handling a route (the browser-side error.tsx cannot log to the server). One line each:
 * the error's name, a coarse class, Next's digest (the same reference the visitor is shown), and the
 * route pattern. Never the message, stack, query, URL query string, cookies or any value: a database
 * error's message can carry the query's parameters.
 */
export function onRequestError(
  error: unknown,
  _request: unknown,
  context: { routePath?: string; routeType?: string; renderSource?: string },
) {
  const { name, digest, message, code } = (error ?? {}) as {
    name?: string;
    digest?: string;
    message?: string;
    code?: string;
  };
  // Judged from the message, but only the class is written out.
  const text = `${name ?? ""} ${code ?? ""} ${message ?? ""}`;
  const kind = /timeout|timed out|57014|CONNECT_TIMEOUT/i.test(text)
    ? "timeout"
    : /query|postgres|relation|connection|ECONN/i.test(text)
      ? "database"
      : /auth|jwt|session/i.test(text)
        ? "auth"
        : /fetch|network|ENOTFOUND|EAI_AGAIN/i.test(text)
          ? "network"
          : "other";
  console.error(
    `[request-error] ${name ?? "Error"} class=${kind} digest=${digest ?? "none"} route=${context.routePath ?? "unknown"} type=${context.routeType ?? "unknown"} render=${context.renderSource ?? "none"}`,
  );
}
