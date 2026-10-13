import { getAvailability } from "../../../backend/handlers/availability";

export async function GET(request: Request) {
  return getAvailability(request);
}
