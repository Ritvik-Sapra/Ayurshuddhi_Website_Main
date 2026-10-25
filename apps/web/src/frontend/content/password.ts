export const forgotPasswordPage = {
  eyebrow: "User Portal",
  title: "Forgot your password?",
  intro: "Enter the email you signed up with and we'll send you a link to choose a new password.",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  submit: "Send reset link",
  submitting: "Sending…",
  /** Shown for every address, registered or not. */
  sent: {
    title: "Check your email",
    body: "If an account exists for that address, we've sent a link to reset your password. It may take a few minutes to arrive.",
  },
  /** Shown when a reset link was used, expired or opened without a session (/forgot-password?error=expired). */
  expired: {
    title: "That reset link has expired",
    body: "Password reset links work once and only for a short time. Enter your email and we'll send you a new one.",
  },
  googleNote:
    "Signed up with Google? You don't need a password: use Continue with Google to log in.",
  backToLogin: { label: "Back to log in", href: "/login" },
  errorMessage: "We couldn't send the link. Please try again in a moment.",
};

export const resetPasswordPage = {
  eyebrow: "User Portal",
  title: "Choose a new password",
  intro:
    "Use 10 to 72 characters with at least one letter and one number. Symbols are welcome but not required.",
  passwordLabel: "New password",
  confirmLabel: "Confirm new password",
  submit: "Save new password",
  submitting: "Saving…",
  errorMessage: "We couldn't change your password. Please try again.",
};

export type ForgotPasswordPageContent = typeof forgotPasswordPage;
export type ResetPasswordPageContent = typeof resetPasswordPage;

/** The shared password field (show/hide toggle, rule checklist, match check). */
export const passwordFieldCopy = {
  show: "Show password",
  checklistLabel: "Password requirements",
  matchLabel: "Passwords match",
  met: "Met: ",
  notMet: "Not met: ",
};
