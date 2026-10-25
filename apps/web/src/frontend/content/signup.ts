export const signUpPage = {
  benefits: {
    eyebrow: "Why join",
    title: "Your wellness, in one place",
    items: [
      "Book and reschedule consultations online",
      "See your upcoming and past visits",
      "Keep your treatment plans and notes together",
      "Book in a few taps with your details saved",
    ],
  },
  form: {
    eyebrow: "User Portal",
    title: "Create your account",
    fields: {
      fullName: { label: "Full Name", placeholder: "Your full name" },
      phone: { label: "Phone", placeholder: "+91 98765 43210" },
      email: { label: "Email", placeholder: "you@example.com" },
      password: { label: "Password", placeholder: "10 to 72 characters" },
      confirmPassword: { label: "Confirm password", placeholder: "Type it again" },
    },
    submit: "Create Account",
    submitting: "Creating account…",
    dividerLabel: "or",
    checkEmail: {
      title: "Check your email to confirm your account",
      body: "We've sent a confirmation link to that address. Open it to finish creating your account. It may take a few minutes to arrive, so check your spam folder too.",
    },
    complete: {
      eyebrow: "One last step",
      title: "Finish your profile",
      intro:
        "Add your phone number so we can reach you about your consultations, and confirm you accept our Terms & Conditions and Privacy Policy.",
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
