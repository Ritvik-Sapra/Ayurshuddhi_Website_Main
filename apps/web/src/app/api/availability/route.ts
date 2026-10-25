import {
  availabilityMethodNotAllowed,
  availabilityOptions,
  getAvailability,
} from "@/backend/handlers/availability";

export async function GET(request: Request) {
  return getAvailability(request);
}

export const OPTIONS = availabilityOptions;
export const POST = availabilityMethodNotAllowed;
export const PUT = availabilityMethodNotAllowed;
export const PATCH = availabilityMethodNotAllowed;
export const DELETE = availabilityMethodNotAllowed;
