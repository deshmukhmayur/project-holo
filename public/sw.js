// Minimal service worker: network-first passthrough, no offline caching (out of scope v1).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", () => self.clients.claim());
self.addEventListener("fetch", () => {});
