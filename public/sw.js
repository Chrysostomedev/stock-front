// Service Worker — SP Services PWA
// À tester UNIQUEMENT sur le build de production (npm run build)
// En mode dev (localhost), ce fichier est ignoré par PwaRegister.tsx

const CACHE_VERSION = "sp-v3";
const STATIC_CACHE  = `sp-static-${CACHE_VERSION}`;

// ── Install : activation immédiate pour purger les anciens caches ──
self.addEventListener("install", () => {
  self.skipWaiting();
});

// ── Activate : supprimer TOUS les vieux caches (dont sp-v2 / shell) ─
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch ──────────────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignorer les requêtes non-GET
  if (request.method !== "GET") return;

  // Ignorer les appels API externes
  if (url.hostname !== self.location.hostname) return;

  // Ignorer les appels API proxy locaux & HMR
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.includes("webpack-hmr")
  ) {
    return;
  }

  // ── Assets statiques Next.js (/_next/static/) ─────────────────
  // Immuables (hash unique par build) → cache-first
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;

        return fetch(request)
          .then((res) => {
            if (res.status === 200) {
              const clone = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(request, clone));
            }
            return res;
          })
          .catch(() => new Response("", { status: 408, statusText: "Offline" }));
      })
    );
    return;
  }

  // ── Navigation HTML : TOUJOURS réseau en priorité, sans cacher ──
  // Évite de servir un vieux HTML qui référence des chunks JS supprimés
  // après un redéploiement (cause principale des écrans figés en PWA).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            "<!doctype html><html lang='fr'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><body style='font-family:system-ui;padding:32px;text-align:center'><h2>Connexion réseau interrompue</h2><p>Vérifiez votre connexion internet puis rechargez la page.</p><button onclick='location.reload()' style='padding:12px 20px;border-radius:10px;border:none;background:#003b95;color:#fff;font-weight:700;cursor:pointer'>Réessayer</button></body></html>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
          )
      )
    );
    return;
  }
});
