// Preloaded by Playwright's application servers. No provider traffic leaves the process.
const original = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === "object" && "url" in input ? input.url : input);
  if (url.href !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
    return original(input, init);
  }
  const form = new URLSearchParams(init?.body);
  const token = form.get("response");
  const host = new URL(process.env.ADMIN_URL || process.env.NEXT_PUBLIC_SITE_URL).hostname;
  return Promise.resolve(
    Response.json({
      success: form.get("secret") === "1x0000000000000000000000000000000AA" && Boolean(token),
      hostname: token === "wrong-host" ? "wrong.example.test" : host,
      action:
        token === "wrong-action"
          ? "other-form"
          : process.env.ADMIN_URL
            ? "staff-sign-in"
            : "web-form",
    }),
  );
};
