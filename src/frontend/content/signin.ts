export const signInPage = {
  eyebrow: "User Portal",
  title: "Welcome back",
  intro: "Log in to see your upcoming consultations and manage your bookings.",
  form: {
    emailLabel: "Email",
    emailPlaceholder: "you@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "••••••••",
    forgotLabel: "Forgot password?",
    /** No reset page yet, so this points at the shared placeholder. */
    forgotHref: "/maintenance",
    submitLabel: "Log In",
    submittingLabel: "Logging in…",
    googleLabel: "Continue with Google",
    dividerLabel: "or",
    /** Shown for a failed email or password (never says which one was wrong). */
    invalidCredentials: {
      message: "Incorrect email or password.",
      prompt: "New here?",
      linkLabel: "Create an account",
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
