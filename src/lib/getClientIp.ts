// Cache client IP for the session to avoid hammering api.ipify.org
let cached: string | null = null;
let inflight: Promise<string> | null = null;

export async function getClientIp(): Promise<string> {
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = fetch("https://api.ipify.org?format=json")
    .then((r) => {
      if (!r.ok) throw new Error("ip fetch failed");
      return r.json();
    })
    .then((d: { ip: string }) => {
      cached = d.ip || "Unknown";
      return cached;
    })
    .catch(() => {
      cached = "Unknown";
      return cached;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
