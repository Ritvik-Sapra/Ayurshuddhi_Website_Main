import { emailField } from "@ayurshuddhi/shared/schemas/email";

/** The only schemes a link built from stored data may use. */
const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

/**
 * `href` when it is an absolute http, https, mailto or tel link (or a same-site path), else null.
 * Everything built from user data goes through here, so `javascript:`, `data:` and the like can
 * never reach an `<a href>`.
 */
export function safeHref(href: string): string | null {
  if (href.startsWith("/") && !href.startsWith("//") && !/[\\\s]/.test(href)) return href;
  try {
    return SAFE_PROTOCOLS.has(new URL(href).protocol) ? href : null;
  } catch {
    return null;
  }
}

/**
 * Call and WhatsApp links for a phone number as people type it: tel: keeps only digits and a
 * leading + (a bare Indian mobile, with or without a trunk 0 or 91, becomes +91...), and wa.me
 * takes digits only. Null when it is not 7 to 15 digits, so the caller shows no link.
 */
export function phoneLinks(phone: string): { tel: string; whatsapp: string } | null {
  const digits = phone.replace(/\D/g, "");
  const international = /^\s*(\+|00)/.test(phone);
  let number: string;
  if (international) number = digits.replace(/^00/, "");
  else if (digits.length === 10) number = `91${digits}`;
  else if (digits.length === 11 && digits.startsWith("0")) number = `91${digits.slice(1)}`;
  else number = digits;
  if (number.length < 7 || number.length > 15) return null;
  const tel = safeHref(`tel:+${number}`);
  const whatsapp = safeHref(`https://wa.me/${number}`);
  return tel && whatsapp ? { tel, whatsapp } : null;
}

/** A same-page link with the given search params; empty values and page 1 are left out. */
export function listHref(path: string, params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "" || (key === "page" && value === 1)) continue;
    query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/**
 * A mailto: link for one address, with an optional subject. The address must be a plain, valid
 * one (no "?", "&", "," or spaces, which would add recipients or headers) and is encoded; the
 * subject is encoded too. Null when the address is not valid, so the caller shows plain text.
 */
export function mailtoHref(email: string, subject?: string | null): string | null {
  const parsed = emailField.safeParse(email);
  if (!parsed.success) return null;
  const [local = "", domain = ""] = parsed.data.split(/@(?=[^@]*$)/);
  const address = `${encodeURIComponent(local)}@${encodeURIComponent(domain)}`;
  const query = subject ? `?subject=${encodeURIComponent(`Re: ${subject}`)}` : "";
  return safeHref(`mailto:${address}${query}`);
}

/** Whether a navigation link points at the page (or a page below the page) the visitor is on. */
export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
