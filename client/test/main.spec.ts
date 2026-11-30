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
