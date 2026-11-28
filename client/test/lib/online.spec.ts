import {exclusive, online} from '@/lib/online';

describe('online', () => {
	afterEach(() => {
		online.value = true;
	});

	it('follows the browser online and offline events', () => {
		globalThis.dispatchEvent(new Event('offline'));
		expect(online.value).toBe(false);
		globalThis.dispatchEvent(new Event('online'));
		expect(online.value).toBe(true);
	});

	it('runs work under the browser lock when there is one, and plainly when there is not', async () => {
		const locks = {request: vi.fn(async (_name: string, work: () => Promise<number>) => work())};
		vi.stubGlobal('navigator', {locks});
		expect(await exclusive('x', async () => 1)).toBe(1);
		expect(locks.request).toHaveBeenCalledWith('x', expect.any(Function));
		vi.stubGlobal('navigator', {});
		expect(await exclusive('x', async () => 2)).toBe(2);
	});
});
