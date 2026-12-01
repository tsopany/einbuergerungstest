import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../../public/sw.js');
let loads = 0;
const dirOf = path.resolve(import.meta.dirname, '../../node_modules/.sw-test');
fs.mkdirSync(dirOf, {recursive: true});

type Handler = (_event: any) => void;

async function load(cacheNames: string[] = [], hits = new Map<string, string>(), precache: string[] = [], reachable = true) {
	const handlers: Record<string, Handler> = {};
	const self = {
		location: {origin: 'https://test.example'},
		addEventListener: (type: string, handler: Handler) => (handlers[type] = handler),
		skipWaiting: vi.fn(),
		clients: {claim: vi.fn(async () => undefined)}
	};
	const deleted: string[] = [];
	const added: string[] = [];
	const caches = {
		match: vi.fn(async (key: string | {url: string}) => hits.get(typeof key === 'string' ? key : key.url)),
		keys: async () => cacheNames,
		delete: async (name: string) => deleted.push(name),
		open: async () => ({put: async (url: string) => added.push(url)})
	};
	class Asked {
		readonly init: {cache: string};

		constructor(_url: string, init: {cache: string}) {
			this.init = init;
		}
	}
	vi.stubGlobal('Request', Asked);
	const fetchMock = vi.fn(async (request: unknown): Promise<unknown> => (request instanceof Asked ? {ok: reachable} : 'network'));
	vi.stubGlobal('self', self);
	vi.stubGlobal('caches', caches);
	vi.stubGlobal('fetch', fetchMock);
	const copy = path.join(fs.mkdtempSync(path.join(dirOf, 'sw-')), 'sw.js');
	fs.writeFileSync(copy, fs.readFileSync(file, 'utf8').replace('PRECACHE = []', `PRECACHE = ${JSON.stringify(precache)}`));
	await import(`${copy}?load=${loads++}`);
	return {handlers, self, deleted, added, fetchMock};
}

const request = (url: string, extra: Record<string, unknown> = {}) => ({url, method: 'GET', mode: 'cors', ...extra});

async function fetchOf(worker: Awaited<ReturnType<typeof load>>, req: unknown) {
	let response: Promise<unknown> | undefined;
	worker.handlers.fetch({request: req, respondWith: (value: Promise<unknown>) => (response = value)});
	return response === undefined ? undefined : await response;
}

describe('service worker', () => {
	it('never touches the api, other origins or anything but GET', async () => {
		const worker = await load();
		expect(await fetchOf(worker, request('https://test.example/api/answers'))).toBeUndefined();
		expect(await fetchOf(worker, request('https://other.example/a.js'))).toBeUndefined();
		expect(await fetchOf(worker, request('https://test.example/a.js', {method: 'POST'}))).toBeUndefined();
		expect(worker.fetchMock).not.toHaveBeenCalled();
	});

	it('answers a navigation with the cached shell, whatever the path', async () => {
		const worker = await load([], new Map([['/shell.html', 'shell']]));
		expect(await fetchOf(worker, request('https://test.example/p/frage/5', {mode: 'navigate'}))).toBe('shell');
	});

	it('serves a static file from the cache first and from the network when it is not cached', async () => {
		const worker = await load([], new Map([['https://test.example/assets/a.js', 'cached']]));
		expect(await fetchOf(worker, request('https://test.example/assets/a.js'))).toBe('cached');
		expect(await fetchOf(worker, request('https://test.example/assets/b.js'))).toBe('network');
	});

	it('precaches into a cache named after the build and waits until the app asks to take over', async () => {
		const worker = await load([], new Map(), ['/index.html', '/assets/a.js']);
		let done: Promise<unknown> | undefined;
		worker.handlers.install({waitUntil: (value: Promise<unknown>) => (done = value)});
		await done;
		expect(worker.added).toEqual(['/index.html', '/assets/a.js']);
		expect(worker.fetchMock.mock.calls.map(([asked]) => (asked as {init: {cache: string}}).init.cache)).toEqual(['reload', 'reload']);
		worker.handlers.message({data: 'other'});
		expect(worker.self.skipWaiting).not.toHaveBeenCalled();
		worker.handlers.message({data: 'skipWaiting'});
		expect(worker.self.skipWaiting).toHaveBeenCalled();
	});

	it('fails the install when a file cannot be fetched, so a broken build never takes over', async () => {
		const worker = await load([], new Map(), ['/index.html'], false);
		let done: Promise<unknown> | undefined;
		worker.handlers.install({waitUntil: (value: Promise<unknown>) => (done = value)});
		await expect(done).rejects.toThrow('/index.html');
		expect(worker.added).toEqual([]);
	});

	it('deletes the caches of older builds only and takes the open pages over', async () => {
		const worker = await load(['einbuergerungstest-old', 'einbuergerungstest-dev', 'someone-else']);
		let done: Promise<unknown> | undefined;
		worker.handlers.activate({waitUntil: (value: Promise<unknown>) => (done = value)});
		await done;
		expect(worker.deleted).toEqual(['einbuergerungstest-old']);
		expect(worker.self.clients.claim).toHaveBeenCalled();
	});
});
