export type Testimonial = { name: string; quote: string; rating: number; tag: string };

/** Photo slots for the about and practitioner galleries. `src` is optional until a photo is set. */
export type GalleryImage = {
  label: string;
  src?: string;
  /** CSS object-position for the crop, e.g. "50% 10%" to keep the top of a tall photo (default centre). */
  focus?: string;
  /** Relative height in a collage column (default 1). More than 1 shows more of a tall photo. */
  grow?: number;
};

/** A credential line under the practitioner's bio; `icon` picks the line icon. */
export type PractitionerCredential = { icon: "mountain" | "scroll" | "leaf"; text: string };

const GALLERY_BASE =
  "https://pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev/images/about_us-page-images/about_us%20";

/** Photos reused by the hero collage, by their R2 number. */
const galleryPhotos: Record<number, GalleryImage> = {
  14: {
    label: "The practitioner taking notes while an elderly woman looks on",
    src: `${GALLERY_BASE}14.jpeg`,
  },
  15: {
    label: "The practitioner holding a patient's wrist to read her pulse",
    src: `${GALLERY_BASE}15.jpeg`,
  },
  16: {
    label: "The practitioner writing notes beside an elderly woman in a headscarf",
    src: `${GALLERY_BASE}16.jpeg`,
  },
};

/** The ten photos of the scroll-split hero collage: three columns of 3, 4 and 3, top to bottom. */
const HERO_BASE =
  "https://pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev/images/about-us-images/about-us%20image%20";

/** Hero collage photos, numbered by their place in the collage (left column 1-3, centre 4-7, right 8-10). */
const heroPhotos: Record<number, GalleryImage> = {
  1: { label: "A man standing in front of a Radio City sign", src: `${HERO_BASE}1.png` },
  2: { label: "A woman and a man talking across a table at an event", src: `${HERO_BASE}2.png` },
  3: { label: "Two people in a Red FM radio studio", src: `${HERO_BASE}3.png` },
  4: { label: "A crowd doing a group exercise session on a lawn", src: `${HERO_BASE}4.png` },
  5: galleryPhotos[14],
  6: {
    label: "Two men holding a book at an event, one wearing a marigold garland",
    src: `${HERO_BASE}6.png`,
    // A tall photo in a wide slot: keep the faces at the top and give the slot more height.
    focus: "50% 8%",
    grow: 1.5,
  },
  7: galleryPhotos[15],
  8: { label: "Two men at the mixing desk of a radio studio", src: `${HERO_BASE}8.png` },
  9: {
    label: "Three men at an event, the one in the middle holding a garland and a gift",
    src: `${HERO_BASE}9.png`,
  },
  10: galleryPhotos[16],
};
const heroLeft = [1, 2, 3];
const heroCenter = [4, 5, 6, 7];
const heroRight = [8, 9, 10];

/** The portraits that fly apart in the "Meet our guides" section. */
const guidePhotos: GalleryImage[] = [
  {
    label: "The practitioner in a backbend yoga pose on a mat beside a lake",
    src: `${GALLERY_BASE}17.JPG`,
  },
  {
    label: "A guest and the practitioner writing notes at a desk",
    src: `${GALLERY_BASE}8.JPG`,
  },
  {
    label: "The practitioner receiving a bouquet of red roses from a visitor",
    src: `${GALLERY_BASE}7.JPG`,
  },
  {
    label: "The practitioner with two guests in a radio studio",
    src: `${GALLERY_BASE}12.JPG`,
  },
];

export const about = {
  storyLink: {
    eyebrow: "Our Story · AyurShuddhi Journal",
    heading: "It began with time to listen.",
    excerpt:
      "Care starts with a one-to-one consultation of 45 minutes. We listen first, taking time to understand a person’s history, routine and concerns.",
    description:
      "We built our clinic in Greater Noida around that first conversation. In the journal, we share what went into that decision and what our name means to us.",
    linkLabel: "Read the full story",
    path: "/our-story",
    cover: {
      label: "Amber bottles among dried herbs on a pale surface",
      src: "https://cdn.sanity.io/images/cncydv6r/development/0669a9a9b9faed6f52a4f5673aeb9380a497d03e-1800x1200.jpg",
    },
  },
  story: {
    headline: "Wisdom Passed Down. Wellness Made Personal.",
    intro:
      "AyurshuddhiWellness was founded on the belief that classical Ayurvedic practice, delivered with care and precision, can transform modern wellbeing.",
    eyebrow: "Our story",
  },
  hero: {
    left: heroLeft.map((n) => heroPhotos[n]),
    center: heroCenter.map((n) => heroPhotos[n]),
    right: heroRight.map((n) => heroPhotos[n]),
    /** Fills the bottom of the green story card (R2: images/about-us-images/about-us image 11.png). */
    storyImage: {
      label: "Two men in conversation in a hotel lounge, one holding a notebook",
      src: `${HERO_BASE}11.png`,
    },
    // TODO(copy): draft wording for the three story blocks. Replace with the clinic's own.
    story: [
      {
        title: "Our Beginning",
        text: "AyurshuddhiWellness began with a simple question: why treat the symptom when the cause can be found? We started as a small consultation room built around pulse reading and patient listening.",
      },
      {
        title: "Our Vision",
        text: "A world where classical Ayurveda is a trusted, everyday part of modern healthcare, practised with precision and explained with care.",
      },
      {
        title: "Our Mission",
        text: "To give every patient an unhurried consultation, a root-cause diagnosis and a plan built around their own body, routine and life.",
      },
    ],
  },
  guides: {
    // TODO(copy): draft wording for the guides section.
    heading: "Meet Our Guides",
    body: "The people behind every consultation: trained in classical Ayurveda, patient with questions, and committed to treating you as a whole person.",
    photos: guidePhotos,
  },
  practitioner: {
    eyebrow: "Our Practitioner",
    name: "Acharya Abbhiraath Singh",
    title: "Nadi Vaidya & Ayurvedacharya",
    // TODO(copy): the sentences after the first are draft wording; replace with the practitioner's own.
    bio: "Trained under Himalayan Gurus in pulse diagnosis, with a Master's in Yogic Science and over a decade treating root causes across body, mind and spirit. Every consultation begins with an unhurried reading of the pulse and a conversation about your routine, diet, sleep and stress, so the plan is built around you rather than a single symptom. Classical Ayurvedic practice is combined with yoga and lifestyle guidance, and each step is explained in plain language so you always understand what you are doing and why.",
    credentials: [
      { icon: "mountain", text: "Trained under Himalayan Gurus" },
      { icon: "scroll", text: "Master's in Yogic Science" },
      { icon: "leaf", text: "Over a decade treating root causes" },
    ] satisfies PractitionerCredential[],
    portrait: {
      label: "The practitioner seated on a sofa working on a laptop",
      src: `${GALLERY_BASE}9.JPG`,
    },
  },
  testimonials: [
    // TODO(copy): sample names and reviews. Replace with real, consented client testimonials before launch.
    {
      name: "Priya Sharma",
      quote:
        "I had struggled with digestion and low energy for years. After my pulse reading, Acharya ji explained exactly why, and within two months my routine and my health felt completely different.",
      rating: 5,
      tag: "Pulse Diagnosis",
    },
    {
      name: "Rajesh Verma",
      quote:
        "The Panchakarma programme was unhurried and deeply thoughtful. Every step was explained, and I left feeling lighter, calmer and far more in tune with my body.",
      rating: 5,
      tag: "Panchakarma",
    },
    {
      name: "Anjali Mehta",
      quote:
        "What I valued most was being listened to. The plan was built around me, my diet, my sleep and my stress, and not handed over as a generic prescription.",
      rating: 5,
      tag: "Personalised Plan",
    },
    {
      name: "Neha Kapoor",
      quote:
        "The yoga and pranayama sessions gave me tools I use every morning. My sleep has settled, my mind is quieter, and I finally understand how my daily habits shape how I feel.",
      rating: 5,
      tag: "Yoga & Meditation",
    },
    {
      name: "Sandeep Arora",
      quote:
        "I came in overwhelmed and worn down. The care, the patience and the simple, practical guidance helped me manage stress without ever feeling rushed or judged.",
      rating: 5,
      tag: "Stress Management",
    },
  ] satisfies Testimonial[],
  testimonialsIntro: { eyebrow: "Stories of healing", title: "In their words" },
};

export type About = typeof about;
