import { Agent, request } from "node:http";

/** Isolate each upload without asking the server to close before its early 413 is read. */
export async function postMalformedBody(
  url: string,
  body: string | undefined,
  headers: Record<string, string>,
) {
  const agent = new Agent({ keepAlive: true });
  try {
    return await new Promise<{ status: number; body: string }>((resolve, reject) => {
      const outgoing = request(
        url,
        {
          method: "POST",
          agent,
          timeout: 10_000,
          headers: { ...headers, "content-length": Buffer.byteLength(body ?? "") },
        },
        (response) => {
          let text = "";
          response.setEncoding("utf8");
          response.on("data", (chunk: string) => {
            text += chunk;
          });
          response.on("error", reject);
          response.on("end", () => resolve({ status: response.statusCode!, body: text }));
        },
      );
      outgoing.on("error", reject);
      outgoing.on("timeout", () => outgoing.destroy(new Error("Malformed request timed out")));
      outgoing.end(body);
    });
  } finally {
    agent.destroy();
  }
}
