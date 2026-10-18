import { about } from "@/frontend/content/about";
import { blogPosts } from "@/frontend/content/blogs";
import { bookPage } from "@/frontend/content/book";
import { contactPage } from "@/frontend/content/contact";
import { privacyPolicy, termsOfService } from "@/frontend/content/legal";
import { forgotPasswordPage, resetPasswordPage } from "@/frontend/content/password";
import { profilePage } from "@/frontend/content/profile";
import { serviceDetails, services } from "@/frontend/content/services";
import { signInPage } from "@/frontend/content/signin";
import { signUpPage } from "@/frontend/content/signup";
import { skeletonDemoDelayMs } from "@/shared/publicEnv";
import { isServiceSlug } from "@ayurshuddhi/shared/services";

/**
 * Async content getters. Pages read content through these so a CMS or database can replace
 * the typed data files later without touching the pages. In development, set
 * SKELETON_DEMO_DELAY_MS (see .env.example) to slow them down and preview loading skeletons.
 */
export async function simulateLatency() {
  if (skeletonDemoDelayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, skeletonDemoDelayMs));
  }
}

export async function getServiceDetail(slug: string) {
  await simulateLatency();
  return isServiceSlug(slug) ? serviceDetails[slug] : undefined;
}

export async function getServices() {
  await simulateLatency();
  return services;
}

export async function getBlogPosts() {
  await simulateLatency();
  return blogPosts;
}

export async function getBlogPost(slug: string) {
  await simulateLatency();
  return blogPosts.find((post) => post.slug === slug && post.published);
}

export async function getAbout() {
  await simulateLatency();
  return about;
}

export async function getContactPage() {
  await simulateLatency();
  return contactPage;
}

export async function getLegalDocument(kind: "privacy" | "terms") {
  await simulateLatency();
  return kind === "privacy" ? privacyPolicy : termsOfService;
}

export async function getSignInPage() {
  await simulateLatency();
  return signInPage;
}

export async function getSignUpPage() {
  await simulateLatency();
  return signUpPage;
}

export async function getProfilePage() {
  await simulateLatency();
  return profilePage;
}

export async function getBookPage() {
  await simulateLatency();
  return bookPage;
}

export async function getForgotPasswordPage() {
  await simulateLatency();
  return forgotPasswordPage;
}

export async function getResetPasswordPage() {
  await simulateLatency();
  return resetPasswordPage;
}
