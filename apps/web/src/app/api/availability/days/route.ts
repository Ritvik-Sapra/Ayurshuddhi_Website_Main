import {
  availabilityMethodNotAllowed,
  availabilityOptions,
  getAvailabilityDays,
} from "@/backend/handlers/availability";

export const GET = getAvailabilityDays;
export const OPTIONS = availabilityOptions;
export const POST = availabilityMethodNotAllowed;
export const PUT = availabilityMethodNotAllowed;
export const PATCH = availabilityMethodNotAllowed;
export const DELETE = availabilityMethodNotAllowed;
