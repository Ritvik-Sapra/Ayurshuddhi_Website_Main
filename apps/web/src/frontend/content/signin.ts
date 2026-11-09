export const signInPage = {
  eyebrow: "User Portal",
  title: "Welcome back",
  intro: "Log in to see your upcoming consultations and manage your bookings.",
  localSignOut: "You have signed out on this device. Your other sessions may still be active.",
  form: {
    emailLabel: "Email",
    emailPlaceholder: "you@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "••••••••",
    forgotLabel: "Forgot password?",
    forgotHref: "/forgot-password",
    submitLabel: "Log In",
    submittingLabel: "Logging in…",
    googleLabel: "Continue with Google",
    dividerLabel: "or",
    /** Shown for a failed email or password (never says which one was wrong). */
    invalidCredentials: {
      message: "Invalid email or password.",
      prompt: "New here?",
      linkLabel: "Create an account",
    },
    /** /login?error=confirmation_failed: an emailed sign-up link expired or was already used. */
    confirmationFailed: {
      message: "This link expired or was already used",
      hint: "Enter the email you signed up with and we'll send you a new confirmation link.",
      emailLabel: "Email",
      resendLabel: "Resend confirmation email",
      resending: "Sending…",
      sentTitle: "Check your email",
      sentBody:
        "If that address has an account waiting to be confirmed, we've sent it a new link. It may take a few minutes to arrive.",
      errorMessage: "We couldn't send a new link. Please try again in a moment.",
    },
    /** Shown after a failed Google or callback sign-in (/login?error=auth) or any other failure. */
    authErrorMessage: "We couldn't sign you in. Please try again.",
  },
  switchPrompt: {
    prompt: "New to Ayurshuddhi?",
    href: "/signup",
    label: "Create an account",
  },
};

export type SignInFormCopy = typeof signInPage.form;
