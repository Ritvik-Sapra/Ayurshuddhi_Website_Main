import { handleAuthCallback } from "@/backend/handlers/authCallback";

// A hang fails in 30 s, not in the platform's 300.
export const maxDuration = 30;

export const GET = handleAuthCallback;
