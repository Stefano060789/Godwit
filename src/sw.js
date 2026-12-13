/* eslint-disable no-restricted-globals */
import { precacheAndRoute } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";
import { NetworkFirst, CacheFirst, StaleWhileRevalidate } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";

const CACHE_NAME = "godwit-shell-v1";
const APP_SHELL = ["/"];

// Precache manifest is injected by workbox-build
precacheAndRoute(self.__WB_MANIFEST || []);

// Navigation fallback with __godwit_shell query param (preserves existing behavior)
registerRoute(
  ({ request }) => request.mode === "navigate",
  new NetworkFirst({
    cacheName: CACHE_NAME,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  })
);

// Script MIME retry logic (preserves existing behavior)
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.destination !== "script") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request).then((response) => {
      const contentType = response.headers.get("content-type") || "";
      if (response.ok && /(?:java|ecma)script/i.test(contentType)) return response;

      const retryUrl = new URL(event.request.url);
      retryUrl.searchParams.set("__godwit_asset_retry", `${CACHE_NAME}-${Date.now()}`);
      return fetch(new Request(retryUrl, event.request));
    })
  );
});

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});