import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { login } from "@/frontend/content/login";

/** Shown on the sign-in page only while the developer bypass is active (local development). */
export function DevLoginHint({ email, password }: { email: string; password: string }) {
  return (
    <InfoPanel title={login.devLogin.title}>
      <p>{login.devLogin.body}</p>
      <p className="mt-2">
        <span className="font-semibold">{login.emailLabel}:</span>{" "}
        <span className="font-mono">{email}</span>
      </p>
      <p>
        <span className="font-semibold">{login.passwordLabel}:</span>{" "}
        <span className="font-mono">{password}</span>
      </p>
    </InfoPanel>
  );
}
