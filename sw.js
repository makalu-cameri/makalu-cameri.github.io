/* Makalu - copia locale della pagina contenitore (index.html).
   Dal 06/12/2026 "prima la rete": all'apertura si prende la pagina aggiornata dalla rete; se la rete non risponde
   entro 3 secondi (o non c'è) si mostra la copia salvata. Così le correzioni al contenitore arrivano subito,
   e senza rete la pagina compare comunque (con il suo messaggio "non collegato a internet").
   Non tocca nient'altro: le pagine vere (Google Apps Script) passano sempre dalla rete. */
var COPIA = 'makalu-contenitore-2';
var PAGINA = './';
var ATTESA_RETE = 3000;

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(COPIA).then(function (c) { return c.add(new Request(PAGINA, { cache: 'reload' })); }).catch(function () {}));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomi) {
    return Promise.all(nomi.filter(function (n) { return n !== COPIA; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || r.mode !== 'navigate') return;
  var u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  var radice = new URL(PAGINA, self.registration.scope).pathname;
  if (u.pathname !== radice && u.pathname !== radice + 'index.html') return;
  var rete = fetch(PAGINA, { cache: 'no-cache' });
  var salva = rete.then(function (risposta) {
    if (risposta && risposta.ok) return caches.open(COPIA).then(function (c) { return c.put(PAGINA, risposta.clone()); });
  }).catch(function () {});
  e.waitUntil(salva);
  var copia = function () { return caches.open(COPIA).then(function (c) { return c.match(PAGINA); }).catch(function () { return null; }); };
  e.respondWith(new Promise(function (ok) {
    var fatto = false, da = function (x) { if (!fatto && x) { fatto = true; ok(x); } };
    rete.then(function (risposta) {
      if (risposta && risposta.ok) da(risposta.clone());
      else copia().then(function (s) { da(s || risposta); });
    }, function () {
      copia().then(function (s) { da(s || Response.error()); });
    });
    setTimeout(function () { copia().then(function (s) { if (s) da(s); }); }, ATTESA_RETE);
  }));
});
