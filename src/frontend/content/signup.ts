export const signUpPage = {
  benefits: {
    eyebrow: "Why join",
    title: "Your wellness, in one place",
    items: [
      "Book and reschedule consultations online",
      "See your upcoming and past visits",
      "Keep your treatment plans and notes together",
      "Book faster with your details saved",
    ],
  },
  form: {
    eyebrow: "User Portal",
    title: "Create your account",
    terms: {
      before: "I agree to the ",
      termsLabel: "Terms of Service",
      termsHref: "/terms",
      between: " and ",
      privacyLabel: "Privacy Policy",
      privacyHref: "/privacy-policy",
      after: ".",
    },
    fields: {
      fullName: { label: "Full Name", placeholder: "Your full name" },
      phone: { label: "Phone", placeholder: "+91 98765 43210" },
      email: { label: "Email", placeholder: "you@example.com" },
      password: { label: "Password", placeholder: "At least 8 characters" },
    },
    submit: "Create Account",
    submitting: "Creating account…",
    dividerLabel: "or",
    checkEmail: {
      title: "Check your email",
      body: "We've sent you a link to confirm your address. Open it to finish creating your account.",
    },
    complete: {
      eyebrow: "One last step",
      title: "Finish your profile",
      intro:
        "Add your phone number so we can reach you about your consultations, and agree to our terms to finish creating your account.",
      emailNote: "From your Google account",
      submit: "Save and continue",
      submitting: "Saving…",
    },
    googleLabel: "Continue with Google",
    authErrorMessage: "We couldn't sign you in. Please try again.",
    switch: {
      prompt: "Already have an account?",
      label: "Log in",
      href: "/login",
    },
  },
};

export type SignUpPageContent = typeof signUpPage;
