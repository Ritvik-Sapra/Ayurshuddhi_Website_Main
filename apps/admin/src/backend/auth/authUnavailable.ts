/**
 * Whether a Supabase Auth error says nothing about the user (the network failed, the service
 * answered 5xx), as opposed to "no valid session". Pure, so tests can import it.
 */
export function authUnavailable(
  error: { name?: string; status?: number } | null | undefined,
): boolean {
  return (
    Boolean(error) && (error?.name === "AuthRetryableFetchError" || (error?.status ?? 0) >= 500)
  );
}
