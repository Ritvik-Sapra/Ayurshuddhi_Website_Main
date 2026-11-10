/** Matches the legacy PKCE verifier, pending-flow index and per-flow verifiers, including chunks. */
export function isPkceVerifierCookie(name: string, storageKey: string): boolean {
  return (
    name.startsWith(`${storageKey}-`) &&
    /^(?:(?:flows|flow-[\w-]{8,64})-)?code-verifier(?:\.(?:0|[1-9]\d*))?$/.test(
      name.slice(storageKey.length + 1),
    )
  );
}
