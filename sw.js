/* Eminence Shadow – Service Worker (Caching: schneller laden + offline) */
var CACHE = "eminence-shadow-v1";
var CORE = ["/", "/index.html"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).catch(function () {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isApiOrAuth(url) {
  return url.hostname.indexOf("supabase.co") !== -1 ||
         url.hostname.indexOf("formsubmit.co") !== -1 ||
         url.hostname.indexOf("web3forms.com") !== -1 ||
         url.hostname.indexOf("youtube.com") !== -1 ||
         url.hostname.indexOf("youtube-nocookie.com") !== -1 ||
         url.hostname.indexOf("googlevideo.com") !== -1;
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (isApiOrAuth(url)) return; // Login, Datenbank, Formulare, Videos: immer live

  // Seiten-Navigation: erst Netzwerk (immer frisch), offline aus dem Cache
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put("/", copy); });
        return res;
      }).catch(function () {
        return caches.match("/").then(function (r) { return r || caches.match("/index.html"); });
      })
    );
    return;
  }

  // Statische Dateien (Skripte, Fonts, Bilder): Cache zuerst, im Hintergrund aktualisieren
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.status === 200 || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
