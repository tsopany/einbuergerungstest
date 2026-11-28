import {clearOutbox, dequeue, enqueue, forgetOwner, forgetSnapshot, forgetUser, loadSnapshot, newId, readOutbox, saveSnapshot, storedUser} from '@/lib/offline';

const me = {id: 'u1', email: 'me@example.com'};
const snapshot = {me, answers: [{questionId: '1', correct: true, answeredAt: 5}], seed: 7, exams: []};

describe('offline storage', () => {
	beforeEach(() => localStorage.clear());

	it('saves and loads a snapshot, and remembers whose it is', () => {
		saveSnapshot(snapshot);
		expect(loadSnapshot('u1')).toMatchObject(snapshot);
		expect(loadSnapshot('u1')?.savedAt).toBeTypeOf('number');
		expect(storedUser()).toEqual(me);
	});

	it('ignores a snapshot of another user, a malformed one and unreadable storage', () => {
		saveSnapshot(snapshot);
		expect(loadSnapshot('u2')).toBeNull();
		localStorage.setItem('offline:u1', JSON.stringify({...snapshot, me: {id: 'u2', email: 'x'}, savedAt: 1}));
		expect(loadSnapshot('u1')).toBeNull();
		localStorage.setItem('offline:u1', JSON.stringify({me, answers: 'no', exams: [], seed: 1, savedAt: 1}));
		expect(loadSnapshot('u1')).toBeNull();
		localStorage.setItem('offline:u1', 'null');
		expect(loadSnapshot('u1')).toBeNull();
		localStorage.setItem('offline:u1', '{broken');
		expect(loadSnapshot('u1')).toBeNull();
	});

	it('has no stored user once the owner is forgotten or the pointer is not a user', () => {
		saveSnapshot(snapshot);
		forgetOwner();
		expect(storedUser()).toBeNull();
		localStorage.setItem('offline:last', JSON.stringify(5));
		expect(storedUser()).toBeNull();
		localStorage.setItem('offline:last', JSON.stringify('ghost'));
		expect(storedUser()).toBeNull();
	});

	it('forgets a user completely', () => {
		saveSnapshot(snapshot);
		enqueue('u1', {id: 'a', path: '/p', body: {}});
		forgetUser('u1');
		expect(loadSnapshot('u1')).toBeNull();
		expect(readOutbox('u1')).toEqual([]);
		expect(storedUser()).toBeNull();
	});

	it('forgets the snapshot of a user but keeps what was not sent yet', () => {
		saveSnapshot(snapshot);
		enqueue('u1', {id: 'a', path: '/p', body: {}});
		forgetSnapshot('u1');
		expect(loadSnapshot('u1')).toBeNull();
		expect(storedUser()).toBeNull();
		expect(readOutbox('u1')).toHaveLength(1);
	});

	it('reports whether a write reached the device, and writes nothing in the demo', () => {
		expect(enqueue('u1', {id: 'a', path: '/p', body: {}})).toBe(true);
		const blocked = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		expect(enqueue('u1', {id: 'b', path: '/p', body: {}})).toBe(false);
		blocked.mockRestore();
		vi.stubEnv('VITE_DEMO', 'true');
		expect(enqueue('u1', {id: 'c', path: '/p', body: {}})).toBe(false);
		saveSnapshot(snapshot);
		expect(loadSnapshot('u1')).toBeNull();
		vi.unstubAllEnvs();
		expect(readOutbox('u1').map((item) => item.id)).toEqual(['a']);
	});

	it('makes a uuid even where the browser cannot', () => {
		expect(newId()).toMatch(/^[0-9a-f-]{36}$/);
		vi.stubGlobal('crypto', {getRandomValues: (array: Uint8Array) => array.fill(7)});
		expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
	});

	it('keeps an outbox in order, per user, and drops items by id', () => {
		enqueue('u1', {id: 'a', path: '/one', body: 1});
		enqueue('u1', {id: 'b', path: '/two', body: 2});
		enqueue('u2', {id: 'c', path: '/three', body: 3});
		expect(readOutbox('u1').map((item) => item.id)).toEqual(['a', 'b']);
		dequeue('u1', 'a');
		expect(readOutbox('u1').map((item) => item.id)).toEqual(['b']);
		clearOutbox('u1');
		expect(readOutbox('u1')).toEqual([]);
		expect(readOutbox('u2')).toHaveLength(1);
	});

	it('skips entries of the wrong shape and survives broken storage', () => {
		localStorage.setItem('outbox:u1', JSON.stringify([{id: 'a', path: '/x', body: 1}, {id: 5}, null, 'x']));
		expect(readOutbox('u1').map((item) => item.id)).toEqual(['a']);
		localStorage.setItem('outbox:u1', '{no');
		expect(readOutbox('u1')).toEqual([]);
		const blocked = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		expect(() => saveSnapshot(snapshot)).not.toThrow();
		blocked.mockRestore();
		const broken = vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
			throw new Error('blocked');
		});
		expect(() => forgetOwner()).not.toThrow();
		broken.mockRestore();
	});
});
