import { test as base } from "@playwright/test";
import { TURNSTILE_TOKEN } from "./turnstile";

const widget = `
(() => {
  const widgets = new Map();
  let sequence = 0;
  const complete = id => setTimeout(() => widgets.get(id)?.callback("${TURNSTILE_TOKEN}"), 35);
  window.turnstile = {
    render(container, options) {
      const expected = location.port.startsWith("32") || location.port === "3001"
        ? "staff-sign-in" : "web-form";
      if (options.action !== expected) throw new Error("Unexpected widget action");
      const id = "test-widget-" + ++sequence;
      widgets.set(id, options);
      complete(id);
      return id;
    },
    ready(callback) { callback(); },
    reset(id) { complete(id); },
    remove(id) { widgets.delete(id); },
    execute(id) { complete(id); },
    getResponse() { return "${TURNSTILE_TOKEN}"; },
    isExpired() { return false; }
  };
  const onload = new URL(document.currentScript.src).searchParams.get("onload");
  if (onload) window[onload]?.();
})();
`;

export * from "@playwright/test";
export const test = base.extend({
  context: async ({ context }, run) => {
    const mediaHost = "pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev";
    await context.route(
      (url) =>
        url.hostname === mediaHost ||
        (url.pathname === "/_next/image" &&
          url.searchParams.get("url")?.startsWith(`https://${mediaHost}/`) === true),
      (route) =>
        route.request().resourceType() === "media"
          ? route.fulfill({ status: 204 })
          : route.fulfill({
              contentType: "image/svg+xml",
              body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"/>',
            }),
    );
    await context.route("https://challenges.cloudflare.com/turnstile/v0/api.js**", (route) =>
      route.fulfill({ contentType: "application/javascript", body: widget }),
    );
    await run(context);
  },
});
