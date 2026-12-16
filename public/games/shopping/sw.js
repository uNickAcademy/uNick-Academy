/* Cache only public game art and files. Room POSTs and player credentials never enter the cache. */
const CACHE = "unick-shopping-v2";
const shell = [
  "/games/shopping",
  "/games/shopping/index.html",
  "/games/shopping/app.mjs",
  "/games/shopping/api.mjs",
  "/games/shopping/engine.mjs",
  "/games/shopping/art.mjs",
  "/games/shopping/views.mjs",
  "/games/shopping/styles.css",
  "/games/shopping/catalogue.json",
  "/games/shopping/assets/unickorn-shopping-480.webp",
  "/games/shopping/assets/unickorn-shopping-768.webp",
  "/games/navigation.css",
  "/games/assets/unick-academy-logo.png",
  "/games/assets/unickorn.png",
  "/games/assets/nunito.ttf",
  "/games/assets/nunito-regular.ttf",
];
// A redirected cached HTML response cannot satisfy a manual-redirect navigation.
// Preserve security headers, but return a plain body on the one-page app's canonical URL.
function plain(response) {
  const headers = new Headers(response.headers);
  headers.delete("Content-Encoding");
  headers.delete("Content-Length");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(shell))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data?.type === "cache-stock")
    e.waitUntil(
      caches
        .open(CACHE)
        .then((c) =>
          Promise.all(
            e.data.urls
              .filter((url) => url.startsWith("/games/assets/cards/"))
              .map((url) => c.add(url).catch(() => {})),
          ),
        ),
    );
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    !/^\/games\/(shopping(?:\/|$)|assets\/|navigation\.css$)/.test(u.pathname)
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then(async (r) => {
        if (r.ok) {
          const c = await caches.open(CACHE);
          await c.put(e.request, r.redirected ? plain(r.clone()) : r.clone());
        }
        return r;
      })
      .catch(async () => {
        const c = await caches.open(CACHE);
        if (e.request.mode === "navigate") {
          const page =
            (await c.match("/games/shopping")) ||
            (await caches.match("/games/shopping"));
          if (page) return plain(page);
        }
        return (
          (await c.match(e.request)) ||
          (await caches.match(e.request)) ||
          new Response("Reconnect to bring this picture back.", { status: 503 })
        );
      }),
  );
});
