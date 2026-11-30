import {createPinia, disposePinia, setActivePinia, type Pinia} from 'pinia';
import {nextTick} from 'vue';

import {ApiError} from '@/lib/api';
import {enqueue, loadSnapshot, pendingLogout, readOutbox, saveSnapshot, storedUser} from '@/lib/offline';
import {online} from '@/lib/online';
import {useAuthStore} from '@/stores/auth';

const ok = (body: unknown) => ({ok: true, status: 200, statusText: 'OK', json: async () => body});
const fail = (status: number) => ({ok: false, status, statusText: 'No', json: async () => ({message: 'No', code: 'no'})});

const pinias: Pinia[] = [];

describe('auth store', () => {
	beforeEach(() => {
		const pinia = createPinia();
		pinias.push(pinia);
		setActivePinia(pinia);
		vi.stubGlobal('navigator', {});
		localStorage.clear();
	});

	afterEach(() => {
		for (const pinia of pinias.splice(0)) disposePinia(pinia);
	});

	const stored = {me: {id: 'u1', email: 'me@example.com'}, answers: [], seed: 1, exams: []};

	it('falls back to the user stored on the device when the network is down', async () => {
		saveSnapshot(stored);
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
		const auth = useAuthStore();
		expect(await auth.signIn()).toEqual(stored.me);
		expect(auth.user).toEqual(stored.me);
	});

	it('answers null when the network is down and nobody is stored on the device', async () => {
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
		expect(await useAuthStore().signIn()).toBeNull();
	});

	it('never falls back to the stored user on a refused session, and forgets who owned the device', async () => {
		saveSnapshot(stored);
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(401)));
		expect(await useAuthStore().signIn()).toBeNull();
		expect(storedUser()).toBeNull();
		expect(loadSnapshot('u1')).not.toBeNull();
	});

	it.each([[500], [502], [503]])('uses the stored user when the server answers %i', async (status) => {
		saveSnapshot(stored);
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(status)));
		expect(await useAuthStore().signIn()).toEqual(stored.me);
		vi.stubGlobal(
			'fetch',
			vi
				.fn()
				.mockResolvedValueOnce(ok({accessToken: 'tok'}))
				.mockResolvedValueOnce(fail(status))
		);
		expect((await useAuthStore().signIn())?.id).toBe('u1');
	});

	it('treats a rate limit like a missing network, so she still gets in from the device copy', async () => {
		saveSnapshot(stored);
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(429)));
		expect(await useAuthStore().signIn()).toEqual(stored.me);
	});

	it('passes a client error on instead of using the stored user', async () => {
		saveSnapshot(stored);
		vi.stubGlobal(
			'fetch',
			vi
				.fn()
				.mockResolvedValueOnce(ok({accessToken: 'tok'}))
				.mockResolvedValueOnce(fail(403))
		);
		await expect(useAuthStore().signIn()).rejects.toMatchObject({status: 403});
	});

	it('forgets the stored user on sign-out and everything of an account that is deleted', async () => {
		saveSnapshot(stored);
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({success: true})));
		const auth = useAuthStore();
		auth.user = stored.me;
		enqueue('u1', {id: 'a', path: '/p', body: {}});
		await auth.signOut();
		expect(storedUser()).toBeNull();
		expect(loadSnapshot('u1')).toBeNull();
		expect(readOutbox('u1')).toHaveLength(1);
		auth.user = stored.me;
		auth.token = 'tok';
		await auth.deleteAccount();
		expect(loadSnapshot('u1')).toBeNull();
	});

	it('saves the state and keeps it on the user', async () => {
		const fetchMock = vi.fn().mockResolvedValue(ok({state: 'BY'}));
		vi.stubGlobal('fetch', fetchMock);
		const auth = useAuthStore();
		auth.token = 'tok';
		auth.user = stored.me;
		await auth.setState('BY');
		expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8115/api/me/state');
		expect(fetchMock.mock.calls[0][1]).toMatchObject({method: 'PUT', body: JSON.stringify({state: 'BY'})});
		expect(auth.user).toEqual({...stored.me, state: 'BY'});
	});

	it('refreshes the token and loads the profile on sign-in', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(ok({accessToken: 'tok'}))
			.mockResolvedValueOnce(ok({id: 'u1', email: 'me@example.com'}));
		vi.stubGlobal('fetch', fetchMock);
		const auth = useAuthStore();
		expect(await auth.signIn()).toEqual({id: 'u1', email: 'me@example.com'});
		expect(auth.token).toBe('tok');
		expect(fetchMock.mock.calls[1][1].headers.authorization).toBe('Bearer tok');
	});

	it('answers null when there is no session', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(401)));
		const auth = useAuthStore();
		expect(await auth.signIn()).toBeNull();
		expect(auth.token).toBeNull();
		await expect(auth.request('/api/me')).rejects.toBeInstanceOf(ApiError);
	});

	it('shares one refresh between callers, using the browser lock when there is one', async () => {
		const locks = {request: vi.fn(async (_name: string, callback: () => Promise<boolean>) => callback())};
		vi.stubGlobal('navigator', {locks});
		const fetchMock = vi.fn().mockResolvedValue(ok({accessToken: 'tok'}));
		vi.stubGlobal('fetch', fetchMock);
		const auth = useAuthStore();
		expect(await Promise.all([auth.refresh(), auth.refresh()])).toEqual([true, true]);
		expect(locks.request).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('refreshes once and retries a request that was refused', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(ok({accessToken: 'old'}))
			.mockResolvedValueOnce(fail(401))
			.mockResolvedValueOnce(ok({accessToken: 'new'}))
			.mockResolvedValueOnce(ok({done: true}));
		vi.stubGlobal('fetch', fetchMock);
		const auth = useAuthStore();
		expect(await auth.request('/api/thing')).toEqual({done: true});
		expect(auth.token).toBe('new');
	});

	it('gives up when the retry cannot refresh, and passes other errors on', async () => {
		const auth = useAuthStore();
		auth.token = 'tok';
		auth.user = stored.me;
		vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(fail(401)).mockResolvedValueOnce(fail(401)));
		await expect(auth.request('/api/thing')).rejects.toMatchObject({status: 401});
		expect(auth.user).toBeNull();
		expect(loadSnapshot('u1')).toBeNull();
		auth.token = 'tok';
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(500)));
		await expect(auth.request('/api/thing')).rejects.toMatchObject({status: 500});
	});

	it('signs out locally even when the server call fails', async () => {
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
		const auth = useAuthStore();
		auth.token = 'tok';
		auth.user = {id: 'u1', email: 'me@example.com'};
		await auth.signOut();
		expect(auth.token).toBeNull();
		expect(auth.user).toBeNull();
	});

	it('remembers a sign-out the server did not hear about and sends it before anything signs her in again', async () => {
		const auth = useAuthStore();
		auth.user = stored.me;
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
		await auth.signOut();
		expect(pendingLogout()).toBe(true);
		expect(await auth.signIn()).toBeNull();
		expect(pendingLogout()).toBe(true);
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(ok({success: true}))
			.mockResolvedValue(fail(401));
		vi.stubGlobal('fetch', fetchMock);
		expect(await auth.signIn()).toBeNull();
		expect(pendingLogout()).toBe(false);
		expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8115/api/auth/logout');
		expect(fetchMock.mock.calls[1][0]).toBe('http://localhost:8115/api/auth/refresh');
	});

	it('keeps a sign-out pending while the server is rate limiting', async () => {
		localStorage.setItem('offline:logout', 'true');
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(429)));
		expect(await useAuthStore().signIn()).toBeNull();
		expect(pendingLogout()).toBe(true);
	});

	it('sends the missed sign-out as soon as the device is online again, and gives up on it when the server answers no', async () => {
		localStorage.setItem('offline:logout', 'true');
		const fetchMock = vi.fn().mockResolvedValue(fail(400));
		vi.stubGlobal('fetch', fetchMock);
		useAuthStore();
		online.value = false;
		await nextTick();
		online.value = true;
		await vi.waitFor(() => expect(pendingLogout()).toBe(false));
		expect(fetchMock).toHaveBeenCalledTimes(1);
		online.value = false;
		await nextTick();
		online.value = true;
		await nextTick();
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('deletes the account and signs out locally', async () => {
		const fetchMock = vi.fn().mockResolvedValue(ok({success: true}));
		vi.stubGlobal('fetch', fetchMock);
		const auth = useAuthStore();
		auth.token = 'tok';
		auth.user = {id: 'u1', email: 'me@example.com'};
		await auth.deleteAccount();
		expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
		expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8115/api/me');
		expect(auth.token).toBeNull();
		expect(auth.user).toBeNull();
	});

	it('keeps the session when the deletion fails', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(500)));
		const auth = useAuthStore();
		auth.token = 'tok';
		auth.user = {id: 'u1', email: 'me@example.com'};
		await expect(auth.deleteAccount()).rejects.toMatchObject({status: 500});
		expect(auth.user).not.toBeNull();
	});
});
