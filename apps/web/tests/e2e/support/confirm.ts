import type { Page } from "@playwright/test";
import { newTestUser } from "./session";

/** Opening an email link is deliberately read-only. Use the browser's same-origin confirmation. */
export async function confirmEmailLink(page: Page, path: string) {
  await page.goto(path);
  if (new URL(page.url()).pathname === "/auth/confirm") {
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
}

/** Supplies a verified recovery link for browser-only form checks. */
export async function openFixtureRecovery(page: Page, user = newTestUser()) {
  await confirmEmailLink(
    page,
    `/auth/confirm?${new URLSearchParams({
      type: "recovery",
      token_hash: `valid:${user.id}:${user.email}`,
    })}`,
  );
}
