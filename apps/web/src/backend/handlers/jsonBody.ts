import "server-only";
import { json } from "@/backend/handlers/http";

const MAX_BYTES = 16 * 1024;

/** Check media type and bound the stream before decoding or parsing client input. */
export async function readJsonBody(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
    return { error: json({ ok: false, message: "Expected application/json." }, 415) };
  }
  const tooLarge = () => ({ error: json({ ok: false, message: "Request is too large." }, 413) });
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return tooLarge();

  const reader = request.body?.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    if (reader) {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) {
          void reader.cancel().catch(() => {});
          return tooLarge();
        }
        body += decoder.decode(value, { stream: true });
      }
    }
    return { data: JSON.parse(body + decoder.decode()) as unknown };
  } catch {
    void reader?.cancel().catch(() => {});
    return { error: json({ ok: false, message: "Invalid request." }, 400) };
  } finally {
    reader?.releaseLock();
  }
}
