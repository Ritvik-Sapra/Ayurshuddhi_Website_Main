/**
 * Whether admins must enter an authenticator code (aal2). Fail-safe: only the exact value "0"
 * switches it off; unset, empty, "false", " 0 " and everything else keep it on. Pure on purpose
 * (no env, no server-only) so the rule can be unit-tested on its own; env.ts feeds it the variable.
 */
export function parseMfaRequired(value: string | undefined): boolean {
  return value !== "0";
}
