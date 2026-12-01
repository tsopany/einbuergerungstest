describe('main', () => {
	beforeEach(() => {
		vi.resetModules();
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: false, status: 401, statusText: 'No', json: async () => ({})}));
		document.body.innerHTML = '<div id="app"></div>';
	});

	it('mounts app into #app and leaves the service worker alone outside production', async () => {
		const register = vi.fn(async () => ({waiting: null, addEventListener: vi.fn()}));
		vi.stubGlobal('navigator', {serviceWorker: {register}});
		await import('@/main');
		expect(document.querySelector('#app')).not.toBeNull();
		expect(register).not.toHaveBeenCalled();
	});

	it('sets the title and the canonical address of the page it opens on', async () => {
		vi.stubGlobal('navigator', {serviceWorker: {register: vi.fn()}});
		window.history.replaceState(null, '', '/impressum');
		await import('@/main');
		await vi.waitFor(() => expect(document.title).toBe('Impressum und Datenschutz | Einbürgerungstest'));
		expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://einbuergerung.schule/impressum');
		window.history.replaceState(null, '', '/');
	});

	it('keeps the prerendered page until the first page is ready', async () => {
		vi.stubGlobal('navigator', {serviceWorker: {register: vi.fn()}});
		const gate = {open: (_response: unknown): void => undefined};
		vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise((resolve) => (gate.open = resolve))));
		document.body.innerHTML = '<div id="app"><p class="prerendered">landing</p></div>';
		const loading = import('@/main');
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(document.querySelector('.prerendered')).not.toBeNull();
		expect(document.querySelector('#app')?.hasAttribute('data-v-app')).toBe(false);
		gate.open({ok: false, status: 401, statusText: 'No', json: async () => ({})});
		await loading;
		expect(document.querySelector('#app')?.hasAttribute('data-v-app')).toBe(true);
		expect(document.querySelector('.prerendered')).toBeNull();
	});

	it('still mounts when the first page cannot be reached', async () => {
		vi.stubGlobal('navigator', {serviceWorker: {register: vi.fn()}});
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: false, status: 500, statusText: 'No', json: async () => ({})}));
		window.history.replaceState(null, '', '/p/frage');
		await import('@/main');
		expect(document.querySelector('#app')?.hasAttribute('data-v-app')).toBe(true);
		window.history.replaceState(null, '', '/');
	});

	it('registers the service worker in production', async () => {
		const register = vi.fn(async () => ({waiting: null, addEventListener: vi.fn()}));
		vi.stubGlobal('navigator', {serviceWorker: {register}});
		vi.stubEnv('PROD', true);
		await import('@/main');
		expect(register).toHaveBeenCalledWith('/sw.js');
	});

	it('does not register it in the demo', async () => {
		const register = vi.fn();
		vi.stubGlobal('navigator', {serviceWorker: {register}});
		vi.stubEnv('PROD', true);
		vi.stubEnv('VITE_DEMO', 'true');
		await import('@/main');
		expect(register).not.toHaveBeenCalled();
	});
});
