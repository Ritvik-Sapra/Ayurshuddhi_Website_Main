export const mfaPage = {
  title: "Two-step sign-in",
  challenge: {
    intro: "Open your authenticator app and enter the 6-digit code for this account.",
  },
  enroll: {
    intro:
      "Admin access needs a second step. Set up an authenticator app (Google Authenticator, 1Password, Authy or similar) to get a 6-digit code each time you sign in.",
    start: "Set up authenticator app",
    starting: "Setting up…",
    scan: "Scan this QR code with your authenticator app.",
    qrAlt: "QR code for your authenticator app",
    manual: "Can't scan it? Enter this key instead:",
    codeHelp: "Then enter the 6-digit code the app shows.",
  },
  codeLabel: "6-digit code",
  submit: "Verify",
  submitting: "Verifying…",
  signOut: "Sign out",
  errors: {
    invalid: "That code did not work. Check the code and try again.",
    not_allowed: "Please sign in again.",
    failed: "Something went wrong. Please try again.",
    already_enrolled: "An authenticator is already set up. Reload this page to enter a code.",
  },
};
