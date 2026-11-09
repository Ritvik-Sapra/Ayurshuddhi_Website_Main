export const login = {
  title: "Sign in",
  intro: "For clinic staff only.",
  localSignOut: "You have signed out on this device. Your other sessions may still be active.",
  google: "Continue with Google",
  or: "or sign in with email",
  emailLabel: "Email",
  passwordLabel: "Password",
  submit: "Sign in",
  submitting: "Signing in…",
  noAccount: "There is no sign-up here. If you need access, ask the clinic owner to add you.",
  errors: {
    limited: "Too many attempts. Please try again in a few minutes.",
    invalid: "Please enter your email address and password.",
    failed: "That email and password did not match. Please try again.",
    bot: "Bot check failed. Please try again.",
    auth: "Sign-in did not finish. Please try again.",
    google: "Google sign-in could not start. Please try again.",
    unavailable: "The sign-in service is not answering right now. Please try again in a minute.",
  },
};

export const forbiddenPage = {
  title: "You don't have access",
  body: "You are signed in, but this account is not set up as an admin. Ask the clinic owner to give you access, or sign out and use a different account.",
  signOut: "Sign out",
};

export const notAdminPage = {
  title: "This account is not an admin",
  body: "You are signed in, but this account is not set up as an admin. Ask the clinic owner to give you access, or sign out and use a different account.",
  signOut: "Sign out",
};
