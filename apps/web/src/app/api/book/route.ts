import { site } from "@/frontend/content/site";
import { handleBooking } from "@/backend/handlers/book";

export const POST = (request: Request) => handleBooking(request, site);
