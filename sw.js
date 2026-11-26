/* Static offline packages are addressed by the generated build digest. */
const base = new URL(self.registration.scope);
const prefix = 'krasin:' + encodeURIComponent(base.pathname) + ':';
const metadataCache = prefix + 'metadata';
const activeKey = new URL('active-package', base);
const indexURL = new URL('offline-index.json', base);
let pending;
const subscribers = new Set();

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function active() {
  const meta = await caches.open(metadataCache);
  const saved = await meta.match(activeKey);
  return saved ? saved.json() : null;
}

async function complete(pkg) {
  if (!pkg || !await caches.has(pkg.cache)) return false;
  const cache = await caches.open(pkg.cache);
  const entries = await cache.keys();
  const urls = new Set(entries.map(request => request.url));
  return pkg.files.every(path => urls.has(new URL(path, base).href));
}

function isIndex(data) {
  return /^[a-f0-9]{16}$/.test(data?.version)
    && Array.isArray(data?.files) && data.files.includes('index.html')
    && data.files.every(path => typeof path === 'string' && /^[\w./-]+$/.test(path) && !path.split('/').includes('..') && !path.startsWith('/'));
}

async function available() {
  const response = await fetch(indexURL, { cache:'no-store', signal:AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Offline index unavailable');
  const pkg = await response.json();
  if (!isIndex(pkg)) throw new Error('Invalid offline index');
  return pkg;
}

async function status() {
  const old = await active();
  const hasSaved = await complete(old);
  const latest = await available().catch(() => null);
  return {
    type:'result', hasSaved,
    kind:hasSaved ? (latest && latest.version !== old.version ? 'updated' : 'saved') : old ? 'partial' : 'unsaved',
  };
}

async function save() {
  const old = await active();
  const hasSaved = await complete(old);
  const pkg = await available().catch(() => null);
  if (!pkg) return { type:'result', kind:'error', hasSaved };
  if (hasSaved && old.version === pkg.version) return { type:'result', kind:'saved', hasSaved:true };

  const cacheName = prefix + pkg.version + '-' + Date.now();
  let count = 0;
  let errors = 0;
  try {
    const candidate = await caches.open(cacheName);
    const files = [...pkg.files];
    const total = files.length;
    async function download() {
      for (let path = files.shift(); path !== undefined; path = files.shift()) {
        try {
          const url = new URL(path, base);
          // Static hosts may redirect index.html to the directory URL. Fetch
          // that entrypoint directly so a cached navigation stays redirect-free.
          const downloadURL = path === 'index.html' ? base : url;
          const response = await fetch(downloadURL, { cache:'reload', signal:AbortSignal.timeout(25000) });
          if (!response.ok || response.type === 'opaque' || new URL(response.url).origin !== base.origin) throw new Error(path);
          const bytes = await response.clone().arrayBuffer();
          if (!bytes.byteLength) throw new Error(path);
          if (pkg.digests?.[path]) {
            const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2,'0')).join('');
            if (digest !== pkg.digests[path]) throw new Error(path);
          }
          await candidate.put(url, response);
          count++;
          for (const port of subscribers) port.postMessage({ type:'progress', count, total });
        } catch { errors++; }
      }
    }
    await Promise.all(Array.from({ length:Math.min(4,total) }, download));
    const next = { ...pkg, cache:cacheName };
    if (errors || !await complete(next)) {
      await caches.delete(cacheName);
      return { type:'result', kind:count ? 'partial' : 'error', hasSaved };
    }
    const meta = await caches.open(metadataCache);
    await meta.put(activeKey, new Response(JSON.stringify(next), { headers:{'Content-Type':'application/json'} }));
    const stale = (await caches.keys().catch(() => [])).filter(name =>
      name.startsWith(prefix) && name !== metadataCache && name !== cacheName && name !== old?.cache);
    await Promise.allSettled(stale.map(name => caches.delete(name)));
    return { type:'result', kind:'saved', hasSaved:true, reload:Boolean(old && old.version !== pkg.version) };
  } catch {
    await caches.delete(cacheName).catch(() => {});
    return { type:'result', kind:count ? 'partial' : 'error', hasSaved };
  }
}

self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port || !['status','save'].includes(event.data?.type)) return;
  if (event.data.type === 'save') subscribers.add(port);
  const operation = event.data.type === 'status'
    ? status()
    : (pending ??= save().finally(() => { pending = null; }));
  event.waitUntil(operation.then(result => port.postMessage(result))
    .catch(() => port.postMessage({ type:'result', kind:'error' }))
    .finally(() => subscribers.delete(port)));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(base.href) || url.pathname === indexURL.pathname) return;
  event.respondWith((async () => {
    const saved = await active().catch(() => null);
    const navigation = request.mode === 'navigate' && (url.pathname === base.pathname || url.pathname === new URL('index.html',base).pathname);
    const entry = navigation ? new URL('index.html',base) : url;
    const relative = entry.pathname.slice(base.pathname.length);
    if (saved?.files.includes(relative)) {
      try {
        const cache = await caches.open(saved.cache);
        const hit = await cache.match(entry, { ignoreSearch:true });
        if (hit) {
          if (navigation && hit.redirected) {
            // Older packages can contain a followed redirect, which a
            // navigation request in manual redirect mode cannot reuse.
            const headers = new Headers(hit.headers);
            headers.delete('Content-Encoding');
            headers.delete('Content-Length');
            return new Response(hit.body, { status:hit.status, headers });
          }
          const range = request.headers.get('Range');
          if (range && /\.(mp3|m4a|ogg|wav)$/.test(relative)) return byteRange(hit, range);
          return hit;
        }
      } catch { /* On an evicted cache, try the network. */ }
    }
    return fetch(request);
  })());
});

async function byteRange(response, range) {
  const bytes = await response.arrayBuffer();
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  const length = bytes.byteLength;
  const start = match?.[1] ? Number(match[1]) : Math.max(0, length - Number(match?.[2]));
  const end = match?.[2] && match[1] ? Math.min(length - 1,Number(match[2])) : length - 1;
  if (!match || (!match[1] && !match[2]) || start > end || start >= length) {
    return new Response(null, { status:416, headers:{ 'Content-Range':`bytes */${length}` } });
  }
  return new Response(bytes.slice(start, end + 1), {
    status:206, headers:{
      'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
      'Accept-Ranges':'bytes',
      'Content-Range':`bytes ${start}-${end}/${length}`,
      'Content-Length':String(end - start + 1),
    },
  });
}
