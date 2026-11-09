import { z } from "zod";

/** Classify the configured key. Supabase verifies JWT signatures at request time. */
export const supabasePublicKey = z.string().refine((value) => {
  if (/^sb_publishable_[\w-]+$/.test(value)) return true;
  const parts = value.split(".");
  if (parts.length !== 3 || parts.some((part) => !/^[\w-]+$/.test(part))) return false;
  try {
    const payload: unknown = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return (
      typeof payload === "object" &&
      payload !== null &&
      "role" in payload &&
      payload.role === "anon"
    );
  } catch {
    return false;
  }
}, "Use a Supabase publishable key or legacy anon key.");
