/** Call and WhatsApp links for an Indian phone number stored with or without +91 or a leading 0. */
export function phoneLinks(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const national = digits.length > 10 ? digits.slice(-10) : digits;
  return { tel: `tel:+91${national}`, whatsapp: `https://wa.me/91${national}` };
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

export function mailtoHref(email: string, subject?: string | null) {
  const query = subject ? `?subject=${encodeURIComponent(`Re: ${subject}`)}` : "";
  return `mailto:${encodeURI(email)}${query}`;
}

/** Whether a navigation link points at the page (or a page below the page) the visitor is on. */
export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
