const VERSION = 'dev';
const PRECACHE = [];
const SHELL = '/shell.html';
const cacheName = () => `einbuergerungstest-${VERSION}`;

function routeOf(request, origin) {
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== origin || url.pathname.startsWith('/api/')) return 'network';
	return request.mode === 'navigate' ? 'shell' : 'static';
}

const cached = (key, request) => caches.match(key).then((hit) => hit ?? fetch(request));

function respond(request) {
	const route = routeOf(request, self.location.origin);
	if (route === 'network') return null;
	return cached(route === 'shell' ? SHELL : request, request);
}

function staleCaches(names) {
	return names.filter((name) => name.startsWith('einbuergerungstest-') && name !== cacheName());
}

function precache(cache) {
	return Promise.all(
		PRECACHE.map((url) =>
			fetch(new Request(url, {cache: 'reload'})).then((response) => {
				if (!response.ok) throw new Error(url);
				return cache.put(url, response);
			})
		)
	);
}

self.addEventListener('install', (event) => {
	event.waitUntil(caches.open(cacheName()).then(precache));
});

self.addEventListener('message', (event) => {
	if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((names) => Promise.all(staleCaches(names).map((name) => caches.delete(name))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const response = respond(event.request);
	if (response) event.respondWith(response);
});
