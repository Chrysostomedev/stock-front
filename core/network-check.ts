/**
 * network-check.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Détecte la connectivité réseau réelle (Internet ou Backend local en dev).
 * ─────────────────────────────────────────────────────────────────────────────
 */

const PING_URL = "https://dns.google/resolve?name=google.com&type=A";

export async function isReallyOnline(timeoutMs = 4000): Promise<boolean> {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    // En développement local, si le navigateur est actif sur localhost, ne pas bloquer le login local si Internet coupe
    if (host === "localhost" || host === "127.0.0.1") {
      return true;
    }
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    console.log("[network-check] navigator.onLine = false → offline");
    return false;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    await fetch(PING_URL, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    return true;
  } catch (err: unknown) {
    clearTimeout(timer);
    const name = (err as any)?.name ?? "unknown";
    console.warn(`[network-check] → false (${name})`);
    return false;
  }
}
