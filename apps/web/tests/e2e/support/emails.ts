import { MOCK_SUPABASE_URL } from "./session";

export type SentEmail = {
  from: string;
  to: string[];
  reply_to?: string;
  subject: string;
  html: string;
  text: string;
};

/** The emails the app asked "Resend" (the mock in mock-supabase.mjs) to send to this address. */
export async function emailsTo(address: string): Promise<SentEmail[]> {
  const response = await fetch(
    `${MOCK_SUPABASE_URL}/__emails-seen?to=${encodeURIComponent(address)}`,
  );
  return (await response.json()).emails;
}
