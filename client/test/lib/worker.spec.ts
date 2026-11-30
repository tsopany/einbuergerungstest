import {applyUpdate, registerWorker, waiting} from '@/lib/worker';

function stubWorker(registration: Record<string, unknown>) {
	const listeners: Record<string, () => void> = {};
	const serviceWorker = {
		register: vi.fn(async () => registration),
		controller: {} as ServiceWorker | null,
		addEventListener: vi.fn((type: string, handler: () => void) => (listeners[type] = handler))
	};
	vi.stubGlobal('navigator', {serviceWorker});
	return {serviceWorker, listeners};
}

describe('worker', () => {
	beforeEach(() => {
		waiting.value = null;
	});

	it('does nothing in a browser without service workers', async () => {
		vi.stubGlobal('navigator', {});
		await registerWorker();
		expect(waiting.value).toBeNull();
	});

	it('registers the worker and reports a new version that is already waiting', async () => {
		const sw = {postMessage: vi.fn()};
		const {serviceWorker} = stubWorker({waiting: sw, addEventListener: vi.fn()});
		await registerWorker();
		expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js');
		expect(waiting.value).toEqual(sw);
	});

	it('reports a new version once it has been installed', async () => {
		const sw = {postMessage: vi.fn()};
		const installing = {addEventListener: vi.fn()};
		const registration: Record<string, any> = {waiting: null, installing, addEventListener: vi.fn()};
		stubWorker(registration);
		await registerWorker();
		expect(waiting.value).toBeNull();
		registration.addEventListener.mock.calls[0][1]();
		registration.waiting = sw;
		installing.addEventListener.mock.calls[0][1]();
		expect(waiting.value).toEqual(sw);
		registration.installing = null;
		registration.addEventListener.mock.calls[0][1]();
	});

	it('does not offer an update on the very first install, when no worker controls the page yet', async () => {
		const sw = {postMessage: vi.fn()};
		const {serviceWorker} = stubWorker({waiting: sw, addEventListener: vi.fn()});
		serviceWorker.controller = null;
		await registerWorker();
		expect(waiting.value).toBeNull();
	});

	it('looks for a new version every hour while the app stays open, and shrugs off a failed look', async () => {
		vi.useFakeTimers();
		const update = vi.fn().mockRejectedValue(new Error('offline'));
		stubWorker({waiting: null, addEventListener: vi.fn(), update});
		await registerWorker();
		await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
		expect(update).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
		expect(update).toHaveBeenCalledTimes(2);
		vi.useRealTimers();
	});

	it('tells the waiting worker to take over and reloads once it has', () => {
		const sw = {postMessage: vi.fn()};
		const {serviceWorker, listeners} = stubWorker({});
		const reload = vi.fn();
		vi.stubGlobal('location', {reload});
		waiting.value = sw as unknown as ServiceWorker;
		applyUpdate();
		expect(sw.postMessage).toHaveBeenCalledWith('skipWaiting');
		expect(serviceWorker.addEventListener).toHaveBeenCalledWith('controllerchange', expect.any(Function), {once: true});
		listeners.controllerchange();
		expect(reload).toHaveBeenCalled();
	});
});
