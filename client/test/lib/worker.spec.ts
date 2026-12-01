import {outdated, registerWorker} from '@/lib/worker';

function stubWorker(registration: Record<string, unknown>, controller: object | null = {}) {
	const listeners: Record<string, () => void> = {};
	const serviceWorker = {
		register: vi.fn(async () => registration),
		controller,
		addEventListener: vi.fn((type: string, handler: () => void) => (listeners[type] = handler))
	};
	vi.stubGlobal('navigator', {serviceWorker});
	return {serviceWorker, listeners};
}

describe('worker', () => {
	beforeEach(() => {
		outdated.value = false;
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('does nothing in a browser without service workers', async () => {
		vi.stubGlobal('navigator', {});
		await registerWorker();
		expect(outdated.value).toBe(false);
	});

	it('registers the worker', async () => {
		const {serviceWorker} = stubWorker({update: vi.fn()});
		await registerWorker();
		expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js');
		expect(outdated.value).toBe(false);
	});

	it('marks the page outdated when a new build takes it over from an old one', async () => {
		const {listeners} = stubWorker({update: vi.fn()});
		await registerWorker();
		listeners.controllerchange();
		expect(outdated.value).toBe(true);
	});

	it('does not mark the page outdated on the very first install, then does on the next build', async () => {
		const {serviceWorker, listeners} = stubWorker({update: vi.fn()}, null);
		await registerWorker();
		serviceWorker.controller = {};
		listeners.controllerchange();
		expect(outdated.value).toBe(false);
		listeners.controllerchange();
		expect(outdated.value).toBe(true);
	});

	it('looks for a new version every hour while the app stays open, and shrugs off a failed look', async () => {
		vi.useFakeTimers();
		const update = vi.fn().mockRejectedValue(new Error('offline'));
		stubWorker({update});
		await registerWorker();
		await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
		expect(update).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
		expect(update).toHaveBeenCalledTimes(2);
		vi.useRealTimers();
	});
});
