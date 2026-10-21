import type { BookingConfirmation } from "./bookingRequest";

/** Shape returned by every form endpoint, read by the client forms. */
export type FormResult =
  | {
      ok: true;
      /** POST /api/book: what was booked, for the confirmation screen. */
      booking?: BookingConfirmation;
      /** Email sign-up: confirmation link sent (or the neutral answer for a known address). */
      checkEmail?: boolean;
    }
  | {
      ok: false;
      message: string;
      /** Machine-readable reason a client can act on, e.g. "profile_incomplete". */
      code?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };
