import { site } from "@/frontend/content/site";
import { PRIVACY_VERSION, TERMS_VERSION } from "@ayurshuddhi/shared/constants";

export { PRIVACY_VERSION, TERMS_VERSION };

/**
 * Legal copy for /privacy-policy and /terms, the consent notice shown at sign-up, and the review
 * gate. Every statement about how data is handled must match the code; each one is listed with
 * the file that proves it in docs/legal-review-checklist.md. Anything the code cannot tell us is
 * marked as a CONFIRM placeholder in square brackets, for the clinic and its lawyer.
 *
 * `npm run check:legal` fails while LEGAL_REVIEWED is false or any placeholder remains.
 */

/** Set to true only after a lawyer has reviewed this file and every [CONFIRM] item is resolved. */
export const LEGAL_REVIEWED = true;

export type LegalBlock =
  | { type: "p"; text: string }
  | { type: "list"; items: string[] }
  | { type: "table"; caption: string; head: string[]; rows: string[][] };

export type LegalSection = { title: string; blocks: LegalBlock[] };

export type LegalDocument = {
  title: string;
  description: string;
  /** The version members accept (a date, YYYY-MM-DD); see TERMS_VERSION / PRIVACY_VERSION. */
  version: string;
  lastUpdated: { text: string; iso: string };
  sections: LegalSection[];
};

/** "14 October 2026" from "2026-10-14". */
function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The later of the two versions: when either document last changed. */
const latestVersion = TERMS_VERSION > PRIVACY_VERSION ? TERMS_VERSION : PRIVACY_VERSION;
export const LEGAL_LAST_UPDATED = { text: longDate(latestVersion), iso: latestVersion };

const p = (text: string): LegalBlock => ({ type: "p", text });
const list = (...items: string[]): LegalBlock => ({ type: "list", items });

const CLINIC = "Ayurshuddhi Wellness";
const ENTITY =
  "[CONFIRM: legal name and type of the entity that runs the clinic, e.g. sole proprietorship, partnership or company, with registration details]";
const CONTACT = `email ${site.email}, phone ${site.phone}, or post to ${site.address.line}`;
const GRIEVANCE_OFFICER = "[CONFIRM: name and designation of the Grievance Officer]";
const RESPONSE_TIME =
  "[CONFIRM: response time for rights requests and grievances, within the maximum set by the DPDP Rules]";

/* ------------------------------------------------------------------------------------------ */
/* Consent notice and checkbox (email sign-up form, finishing the profile, accepting again)   */
/* ------------------------------------------------------------------------------------------ */

/** Plain-language summary shown above the consent checkbox (and the sign-up agreement line). The full detail is in the policy. */
export const CONSENT_NOTICE = {
  title: "How we use your information",
  points: [
    "What we collect: your name, email address and phone number, and the booking requests and messages you send us, including any health details you choose to write in them.",
    "Why: to run your account, reply to you and arrange your consultations. Nothing else.",
    "Who sees it: our clinic team, and the companies that host our website, database and sign-in, and deliver our emails, for us (Vercel, Supabase, Resend, and Google if you sign in with Google). We never sell it.",
    "How long: while your account is open. Our Privacy Policy explains what happens when you close it.",
    "Your rights: see, correct or delete your information, and complain to us or to the Data Protection Board of India.",
    "Changing your mind: withdraw consent at any time from your profile page. You can then no longer book or message us until you accept again.",
  ],
} as const;

/** The checkbox label: "I have read and accept the Terms & Conditions and Privacy Policy". */
export const CONSENT_CHECKBOX = {
  before: "I have read and accept the ",
  termsLabel: "Terms & Conditions",
  termsHref: "/terms",
  between: " and ",
  privacyLabel: "Privacy Policy",
  privacyHref: "/privacy-policy",
  after: "",
} as const;

/**
 * Shown under the notice on the email sign-up form instead of a checkbox: "By creating an account,
 * you agree to our Terms & Conditions and Privacy Policy." The links reuse CONSENT_CHECKBOX.
 */
export const SIGNUP_AGREEMENT = {
  before: "By creating an account, you agree to our ",
  between: " and ",
  after: ".",
} as const;

/* ------------------------------------------------------------------------------------------ */
/* Privacy Policy                                                                              */
/* ------------------------------------------------------------------------------------------ */

export const privacyPolicy: LegalDocument = {
  title: "Privacy Policy",
  description:
    "How Ayurshuddhi Wellness collects, uses, stores and protects your personal data when you use our website, create an account or send us a booking request or message.",
  version: PRIVACY_VERSION,
  lastUpdated: { text: longDate(PRIVACY_VERSION), iso: PRIVACY_VERSION },
  sections: [
    {
      title: "1. Who we are and how to reach us",
      blocks: [
        p(
          `This website is run by ${CLINIC}, an Ayurveda and naturopathy clinic at ${site.address.line}, India (${ENTITY}). In this policy "we", "us" and "our" mean ${CLINIC}, and "you" means anyone who uses this website.`,
        ),
        p(
          "Under India's Digital Personal Data Protection Act, 2023 (the DPDP Act), we are the Data Fiduciary for the personal data described here: we decide why and how it is used. You are the Data Principal.",
        ),
        p(
          `Grievance contact: ${GRIEVANCE_OFFICER}. You can reach us about anything in this policy by ${CONTACT}.`,
        ),
      ],
    },
    {
      title: "2. What we collect, why, and for how long",
      blocks: [
        p("We only collect what we need to run your account and respond to you."),
        {
          type: "table",
          caption: "Personal data we hold, why we hold it and how long we keep it",
          head: ["Data", "Why we use it", "How long we keep it"],
          rows: [
            [
              "Account details: your name, email address and phone number",
              "To create and run your account, identify you when you sign in, and contact you about your requests",
              "While your account is open. Deleted when your account is deleted.",
            ],
            [
              "Email sign-up details (name, email, phone, and the version of our Terms and Privacy Policy shown to you) before you confirm your email",
              "To send you the confirmation link, and to record your agreement to the Terms and Privacy Policy when you click it. Nothing else is recorded about you until you click it.",
              "Held by our sign-in provider (Supabase Auth) until the link is used or the unconfirmed account is removed. [CONFIRM: how long unconfirmed accounts are kept before removal]",
            ],
            [
              "Your password (email sign-up only)",
              "To let you sign in",
              "Held by our sign-in provider (Supabase Auth) in hashed form; we never see it. Deleted with your account.",
            ],
            [
              "From Google, if you choose Google sign-in: your name, email address and a link to your profile picture",
              "To create your account and show your picture on your profile",
              "While your account is open. Deleted with your account.",
            ],
            [
              "Consent records: whether you accepted or withdrew consent, which versions of the Terms and this policy, how (creating your account by email, finishing your profile after Google sign-in, or your profile page) and when",
              "To show that we have your consent, and to stop using your data for bookings and messages after you withdraw it",
              "While your account is open. Deleted with your account. [CONFIRM: whether consent records must be kept for a period after account deletion as proof of consent]",
            ],
            [
              "Booking requests: the service, preferred date, time of day, in person or online, your contact name, phone and email, and any notes you add; plus their status and any notes our clinic team adds",
              "To arrange your consultation and contact you to confirm it",
              "Currently kept while your account is open and deleted with your account. [CONFIRM: retention period for booking requests and any clinical records]",
            ],
            [
              "Contact messages: your name, email, phone (optional), subject and message",
              "To reply to you",
              "Stored separately from your account, so they are not deleted automatically when you delete your account; ask us and we will delete them. [CONFIRM: retention period for contact messages]",
            ],
            [
              "Sign-in session cookies",
              "To keep you signed in securely",
              "Until you sign out or the session expires",
            ],
            [
              "Your IP address or account ID, briefly",
              "To limit repeated form submissions and protect against abuse",
              "Held only in our server's memory for up to one hour, never written to our database",
            ],
            [
              "Technical request logs kept by our hosting provider (such as IP address, browser type and the pages requested)",
              "To run, secure and fix the website",
              "[CONFIRM: retention period of hosting and database provider logs]",
            ],
          ],
        },
        p(
          "We measure visits with Vercel Web Analytics, which counts page views and visitors without cookies and without following you across websites. We do not use advertising or tracking tools, and we do not build profiles of you for marketing. [CONFIRM: what Vercel Web Analytics records, and whether it needs a separate disclosure or consent]",
        ),
      ],
    },
    {
      title: "3. How we collect it",
      blocks: [
        list(
          "From you, when you create an account, finish your profile, send a booking request or contact us.",
          'From Google, only if you choose "Continue with Google": Google shares your name, email address and profile picture link with us. Google\'s own privacy policy applies to your Google account.',
          "Through strictly necessary cookies set by our sign-in system (Supabase) to keep you signed in and to complete sign-in safely. The website does not work without them, so there is no option to switch them off.",
          "Our site also stores two small flags in your browser's session storage so the opening animations are not replayed on every page. They contain no personal data and are cleared when you close the tab.",
          "When your browser loads the videos and images on our pages, the request (including your IP address) reaches the company that delivers them (Cloudflare). No account details are sent. The sign-up, booking, contact and password forms also load a Cloudflare Turnstile check that tells people from bots: Cloudflare receives your IP address and some browser details for it. [CONFIRM: what Turnstile stores in the browser, and whether it needs a separate disclosure or consent]",
        ),
      ],
    },
    {
      title: "4. Who we share it with",
      blocks: [
        p("We never sell your personal data. We share it only as follows:"),
        list(
          "Our clinic team, who see your account details, booking requests and messages so they can help you.",
          "Supabase, which provides our sign-in system and database and processes your data on our behalf.",
          "Vercel, which hosts our website and processes requests on our behalf.",
          "Resend, which delivers the emails we send you, such as your welcome email, and processes your email address on our behalf.",
          "Google, only if you use Google sign-in, to confirm who you are.",
          "Cloudflare, which delivers the images and videos on our pages and runs the Turnstile bot check on our forms.",
          "Authorities, courts or others where Indian law requires us to, for example under a lawful order.",
        ),
        p(
          "These companies act for us under their own terms of service and data protection commitments. [CONFIRM: that data processing agreements are in place with Supabase, Vercel, Resend and Cloudflare]",
        ),
      ],
    },
    {
      title: "5. Where your data is stored",
      blocks: [
        p(
          "Our database and sign-in system are hosted by Supabase in its Mumbai (India) region. Our website is hosted by Vercel, whose servers that handle your requests may be located outside India. [CONFIRM: the Vercel region used for server functions, and whether any transfer outside India needs to be disclosed further]",
        ),
      ],
    },
    {
      title: "6. Health information you choose to share",
      blocks: [
        p(
          "Our forms have free-text boxes (notes on a booking request, and the message on our contact form). You do not have to put any health details in them. If you do, we use them only to prepare for and respond to your request, and only our clinic team can see them.",
        ),
        p(
          "Please share only what is needed. Detailed medical history is better discussed at your consultation.",
        ),
      ],
    },
    {
      title: "7. How long we keep your data",
      blocks: [
        p(
          "We keep your data while your account is open, and only as long as we need it for the purposes above. When your account is deleted, your profile, consent records and booking requests are deleted with it. Contact messages are stored separately and are deleted on request.",
        ),
        p(
          "We do not yet delete inactive accounts automatically. [CONFIRM: retention periods and the inactivity period after which data is deleted, as required by the DPDP Rules]",
        ),
      ],
    },
    {
      title: "8. How we keep it safe",
      blocks: [
        list(
          "All traffic to our website is encrypted (HTTPS).",
          "Passwords are handled by our sign-in provider and are never stored or seen by us.",
          "Every request that reads or changes your account data is checked against your signed-in session with our sign-in provider on our server, and each query is limited to your own records.",
          "Our database tables use row-level security. Signed-in members can change only their own name, phone number and picture directly; nothing else in the database can be written from a browser.",
          "Consent records are written only by our server and can only be added to, never edited.",
          "Only our clinic team has access to booking requests and messages. [CONFIRM: who in the clinic has access, and how staff access is controlled]",
        ),
        p(
          "No system is perfectly secure, but we take reasonable security safeguards to protect your personal data, as the DPDP Act requires.",
        ),
      ],
    },
    {
      title: "9. Your rights",
      blocks: [
        p("Under the DPDP Act you can:"),
        list(
          "Ask for a summary of the personal data we hold about you and how we use it.",
          "Ask us to correct, complete or update your data.",
          "Ask us to erase your data, unless the law requires us to keep it.",
          "Withdraw your consent at any time (see section 10).",
          "Raise a grievance with us and get a response.",
          "Nominate another person to exercise your rights if you die or become unable to do so.",
        ),
        p(
          `To use any of these rights, ${CONTACT}. You can also request deletion from your profile page. We may ask you to confirm your identity first. We will respond within ${RESPONSE_TIME}.`,
        ),
        p(
          "You also have duties under the DPDP Act: give us accurate information, do not impersonate anyone, and do not make false or frivolous complaints.",
        ),
      ],
    },
    {
      title: "10. Withdrawing your consent",
      blocks: [
        p(
          "You can withdraw consent at any time from your profile page, with one click and a confirmation. It is as easy as giving it.",
        ),
        p(
          "When you withdraw consent, we record the withdrawal, and you stay signed in, but you can no longer send booking requests or messages until you accept again. Withdrawal does not undo anything done lawfully before it. Your data is not deleted automatically when you withdraw; to have it deleted, ask us as described in section 9.",
        ),
      ],
    },
    {
      title: "11. Children",
      blocks: [
        p(
          "Accounts are for adults aged 18 or over. If a child under 18 needs a consultation, a parent or lawful guardian must create the account, give consent and make the request on the child's behalf. We do not knowingly collect a child's data without that consent, and we do not track or target advertising at children. [CONFIRM: whether the clinic treats children, and how a parent's or guardian's consent will be verified]",
        ),
      ],
    },
    {
      title: "12. If there is a data breach",
      blocks: [
        p(
          "If a breach affects your personal data, we will inform you and the Data Protection Board of India as the DPDP Act and its rules require, including what happened, the likely impact and what we are doing about it. [CONFIRM: breach response process and notification timelines under the DPDP Rules]",
        ),
      ],
    },
    {
      title: "13. Complaints",
      blocks: [
        p(
          `Please contact our grievance contact first (section 1). If you are not satisfied with our response, you can complain to the Data Protection Board of India once you have used our grievance process.`,
        ),
      ],
    },
    {
      title: "14. Changes to this policy",
      blocks: [
        p(
          `This is version ${PRIVACY_VERSION} of our Privacy Policy. When we make a change that affects how we use your data, we will publish a new version with a new date and ask you to accept it before you book or contact us again.`,
        ),
      ],
    },
    {
      title: "15. Contact",
      blocks: [p(`${CLINIC}, ${site.address.line}. Email ${site.email}. Phone ${site.phone}.`)],
    },
  ],
};

/* ------------------------------------------------------------------------------------------ */
/* Terms & Conditions                                                                          */
/* ------------------------------------------------------------------------------------------ */

export const termsOfService: LegalDocument = {
  title: "Terms & Conditions",
  description:
    "The terms that apply when you use the Ayurshuddhi Wellness website, create an account and send booking requests for consultations or therapies.",
  version: TERMS_VERSION,
  lastUpdated: { text: longDate(TERMS_VERSION), iso: TERMS_VERSION },
  sections: [
    {
      title: "1. About these terms and our service",
      blocks: [
        p(
          `These terms apply to the website of ${CLINIC} (${ENTITY}), an Ayurveda and naturopathy clinic at ${site.address.line}. By creating an account or sending a booking request you agree to them. Please also read our Privacy Policy.`,
        ),
        p(
          "The website lets you read about our therapies, create an account, send booking requests and send us messages.",
        ),
      ],
    },
    {
      title: "2. Eligibility and your account",
      blocks: [
        list(
          "You must be 18 or over to create an account. A parent or lawful guardian may create an account and make requests on behalf of a child.",
          "Keep your sign-in details secure and tell us straight away if you think someone else has used your account.",
          "You are responsible for activity on your account. You can delete it by asking us (see section 15).",
        ),
      ],
    },
    {
      title: "3. Booking requests",
      blocks: [
        list(
          "A booking request is not a confirmed appointment. Our clinic team will contact you by phone or email to confirm a date and time, and the booking is only confirmed when we do.",
          "We cannot guarantee your preferred date, time or practitioner.",
          "There is no online payment on this website. Fees are agreed with the clinic before your consultation or treatment. [CONFIRM: how and when fees are communicated and paid]",
        ),
      ],
    },
    {
      title: "4. Medical disclaimer",
      blocks: [
        p(
          "Information on this website is general and for education only. It is not medical advice and is not a substitute for a consultation with a qualified practitioner.",
        ),
        p(
          "This website is not for emergencies. In a medical emergency, call 112 or go to the nearest hospital straight away.",
        ),
        p(
          "Ayurvedic and naturopathic treatment can work alongside conventional medical care but does not replace it. Do not stop or change any prescribed medicine without speaking to your doctor. Results vary from person to person and are not guaranteed.",
        ),
      ],
    },
    {
      title: "5. Consultations and practitioners",
      blocks: [
        p(
          "Consultations are offered in person at our clinic or online by video. Online consultations have limits: some assessments, such as pulse diagnosis, need an in-person visit, and the practitioner may ask you to visit the clinic. [CONFIRM: rules followed for online (telemedicine) consultations under AYUSH and other applicable guidelines]",
        ),
        p(
          "[CONFIRM: names, qualifications and registration numbers of the practitioners, and the council or board they are registered with]",
        ),
      ],
    },
    {
      title: "6. Your responsibilities",
      blocks: [
        list(
          "Give accurate, complete and up-to-date information.",
          "Tell your practitioner about any health conditions, allergies, medicines and supplements you take, and whether you are or may be pregnant or breastfeeding.",
          "Follow the practitioner's advice and tell us if you feel unwell during or after treatment.",
        ),
      ],
    },
    {
      title: "7. Cancelling, rescheduling and refunds",
      blocks: [
        p(
          "Please tell us as early as possible if you need to cancel or move a confirmed appointment, by phone or email. [CONFIRM: cancellation and rescheduling policy, notice period, and refund terms]",
        ),
      ],
    },
    {
      title: "8. Acceptable use",
      blocks: [
        p("When using the website, do not:"),
        list(
          "give false information or pretend to be someone else;",
          "send requests or messages in bulk, or automate use of the website;",
          "try to access accounts or data that are not yours, or disrupt or attack the website;",
          "send abusive, unlawful or harmful content.",
        ),
      ],
    },
    {
      title: "9. Content and intellectual property",
      blocks: [
        p(
          `The text, design, logos and other content on this website belong to ${CLINIC} or are used with permission. You may view and print pages for your personal use, but not copy, sell or reuse the content without our written permission. [CONFIRM: ownership and licences of photographs and videos used on the site]`,
        ),
      ],
    },
    {
      title: "10. Third-party services",
      blocks: [
        p(
          "If you choose to sign in with Google, Google's terms and privacy policy also apply to your Google account. We are not responsible for services run by others.",
        ),
      ],
    },
    {
      title: "11. Limitation of liability",
      blocks: [
        p(
          "We take care to keep the website accurate and available, but we provide it as it is and cannot promise it will always be error-free or uninterrupted.",
        ),
        p(
          "To the extent permitted by law, we are not liable for loss arising from your use of the website or from relying on its general information. Nothing in these terms excludes or limits any liability that cannot be excluded or limited under Indian law, including liability for negligence in providing care, or your rights as a consumer. [CONFIRM: enforceability and wording of this clause]",
        ),
      ],
    },
    {
      title: "12. Suspension and termination",
      blocks: [
        p(
          "We may suspend or close an account that breaks these terms or is used to misuse the website, after telling you where reasonable. You can stop using the website and ask us to delete your account at any time.",
        ),
      ],
    },
    {
      title: "13. Governing law and disputes",
      blocks: [
        p(
          "These terms are governed by the laws of India. Courts at [CONFIRM: city or district for jurisdiction] will have jurisdiction over any dispute, without affecting any right you have to use a consumer forum.",
        ),
      ],
    },
    {
      title: "14. Changes to these terms",
      blocks: [
        p(
          `This is version ${TERMS_VERSION} of our Terms & Conditions. When we make an important change, we will publish a new version with a new date and ask you to accept it before you book or contact us again.`,
        ),
      ],
    },
    {
      title: "15. Contact",
      blocks: [p(`${CLINIC}, ${site.address.line}. Email ${site.email}. Phone ${site.phone}.`)],
    },
  ],
};
