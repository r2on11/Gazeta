/* Service worker i thjeshtë: faqja hapet edhe pa internet. Kërkesat e jashtme (ESPN, moti, ikonat) nuk ruhen. */
var CACHE="gazeta-shqip-v1";
var SHELL=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-180.png"];

self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL)}));
  self.skipWaiting();
});

self.addEventListener("activate",function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}));
    }).then(function(){return self.clients.claim()})
  );
});

self.addEventListener("fetch",function(e){
  var req=e.request;
  if(req.method!=="GET")return;

  var url=new URL(req.url);
  if(url.origin!==self.location.origin)return;

  /* Rrjeti së pari (që të marrësh versionin e ri), cache si rezervë kur je offline */
  e.respondWith(
    fetch(req).then(function(res){
      var copy=res.clone();
      caches.open(CACHE).then(function(c){c.put(req,copy)});
      return res;
    }).catch(function(){
      return caches.match(req).then(function(r){return r||caches.match("index.html")});
    })
  );
});
