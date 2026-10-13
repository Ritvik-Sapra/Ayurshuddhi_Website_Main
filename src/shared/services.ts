import { z } from "zod";

type ServiceInfo = {
  slug: string;
  /** Display name, used in headings, cards and the booking form. */
  name: string;
  /** One line, shown on service cards. */
  summary: string;
  /** Unknown until the clinic sets it. */
  durationMinutes?: number;
};

/** The single list of services. Add a service here and its page, card and booking option follow. */
export const SERVICES = [
  {
    slug: "ayurveda",
    name: "Ayurveda",
    summary:
      "Personalised herbal formulations, diet, and daily rhythm, prescribed to your own constitution.",
  },
  {
    slug: "naturopathy",
    name: "Naturopathy",
    summary: "Healing drawn from the elements — water, earth, sunlight, and unhurried rest.",
  },
  {
    slug: "panchakarma",
    name: "Panchakarma",
    summary:
      "Classical five-fold purification that clears accumulated toxins and renews the tissues.",
  },
  {
    slug: "pulse-diagnosis",
    name: "Pulse Diagnosis (Nadi Pariksha)",
    summary: "Reading the pulse to trace imbalance in the doshas long before symptoms surface.",
  },
  {
    slug: "tongue-diagnosis",
    name: "Tongue Diagnosis",
    summary: "The tongue reveals digestion, accumulation, and the state of your inner terrain.",
  },
  {
    slug: "rakht-mokshan-leech-therapy",
    name: "Rakht Mokshan and Leech Therapy",
    summary: "Gentle bloodletting, an age-old remedy for skin conditions and stagnant circulation.",
  },
  {
    slug: "agni-karma",
    name: "Agni Karma",
    summary: "Precise thermal cautery from classical surgery, used to quiet persistent joint pain.",
  },
  {
    slug: "yoga-pranayama-meditation",
    name: "Yoga, Pranayama, and Meditation",
    summary: "Movement, breath, and stillness practised together to steady body and mind.",
  },
  {
    slug: "depression-stress-management",
    name: "Depression and Stress Management",
    summary: "Sattvic routine, herbs, and breathwork to restore calm and lift the spirit.",
  },
] as const satisfies readonly ServiceInfo[];

export type Service = (typeof SERVICES)[number] & { durationMinutes?: number };
export type ServiceSlug = Service["slug"];

export const SERVICE_SLUGS = SERVICES.map((service) => service.slug) as [
  ServiceSlug,
  ...ServiceSlug[],
];

export const serviceSlugSchema = z.enum(SERVICE_SLUGS, "Please choose a service");

export function isServiceSlug(value: string): value is ServiceSlug {
  return serviceSlugSchema.safeParse(value).success;
}

export function getService(slug: ServiceSlug): Service {
  return SERVICES.find((service) => service.slug === slug)!;
}
