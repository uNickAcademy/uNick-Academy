/* Cache only this game's shell and pictures. Never cache room traffic. */
const CACHE = "unick-memory-v2-3";
const shell = [
  "/games",
  "./",
  "./index.html",
  "./styles.css",
  "./navigation.css",
  "./assets/unick-academy-logo.png",
  "./app.mjs",
  "./api.mjs",
  "./engine.mjs",
  "./config.js",
  "./topics.json",
  "./assets/unickorn.png",
  "./assets/nunito.ttf",
  "./assets/nunito-regular.ttf",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(shell);
      const response = await fetch("./topics.json");
      const topics = await response.json();
      await cache.addAll(
        topics.map(
          (topic) => new URL(topic.cards[0].src, self.location.href).href,
        ),
      );
    }),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "cache-topic")
    event.waitUntil(
      caches
        .open(CACHE)
        .then((cache) =>
          Promise.all(
            event.data.urls
              .filter((url) =>
                url.startsWith(
                  new URL("./assets/cards/", self.location.href).href,
                ),
              )
              .map((url) => cache.add(url).catch(() => {})),
          ),
        ),
    );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== location.origin ||
    !url.href.startsWith(self.registration.scope) ||
    url.pathname.includes("/api/")
  )
    return;
  event.respondWith(
    fetch(event.request)
      .then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        }
        return response;
      })
      .catch(
        async () =>
          (await caches.match(event.request)) ||
          (event.request.mode === "navigate"
            ? await caches.match("/games")
            : null) ||
          new Response("Please reconnect to load your pictures.", {
            status: 503,
          }),
      ),
  );
});
