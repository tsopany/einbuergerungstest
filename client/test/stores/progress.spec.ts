import {disposePinia, setActivePinia, type Pinia} from 'pinia';
import {nextTick} from 'vue';

import {down, fail, serverAnswer, signedIn, stubApi} from '../_helpers/api';
import {enqueue, loadSnapshot, readOutbox, saveSnapshot} from '@/lib/offline';
import {online} from '@/lib/online';
import {questionById} from '@/lib/questions';
import {useAuthStore} from '@/stores/auth';
import {useProgressStore} from '@/stores/progress';
import {EXAM, idNumber, questionIds} from '#shared/ids';

const NW_IDS = questionIds('NW');

const routes = () => ({
	'GET /api/answers': [serverAnswer('1', true), serverAnswer('2', false)],
	'GET /api/seed': {seed: 42},
	'GET /api/exams': [{id: 7, startedAt: 1, finishedAt: 2, score: 20, passed: true}]
});

const pinias: Pinia[] = [];

function store() {
	const pinia = signedIn();
	pinias.push(pinia);
	setActivePinia(pinia);
	return useProgressStore();
}

describe('progress store', () => {
	beforeEach(() => localStorage.clear());

	afterEach(() => {
		for (const pinia of pinias.splice(0)) disposePinia(pinia);
	});

	it('loads answers, seed and exams once, and shares a load in flight', async () => {
		const calls = stubApi(routes());
		const progress = store();
		await Promise.all([progress.load(), progress.load()]);
		await progress.load();
		expect(calls.map((call) => call.path).sort((a, b) => a.localeCompare(b))).toEqual(['/api/answers', '/api/exams', '/api/seed']);
		expect(progress.loaded).toBe(true);
		expect(progress.seed).toBe(42);
		expect(progress.answers.map((answer) => [answer.questionId, answer.correct])).toEqual([
			['1', true],
			['2', false]
		]);
		expect(progress.exams).toHaveLength(1);
	});

	it('lets a failed load be tried again', async () => {
		stubApi({...routes(), 'GET /api/seed': fail(500)});
		const progress = store();
		await expect(progress.load()).rejects.toMatchObject({status: 500});
		expect(progress.loaded).toBe(false);
		const calls = stubApi(routes());
		await progress.load();
		expect(calls).toHaveLength(3);
		expect(progress.loaded).toBe(true);
	});

	it('derives the summary, the weakest questions and the rates from the answers', async () => {
		stubApi(routes());
		const progress = store();
		await progress.load();
		expect(progress.summary).toMatchObject({seen: 2, mastered: 0, unseen: 308, phase: 'coverage'});
		expect(progress.weakestIds).toEqual(['2', '1']);
		expect(progress.rates().overall).toEqual({correct: 1, total: 2, rate: 0.5});
		const chance = progress.readinessNow();
		expect(chance.probability).toBeGreaterThanOrEqual(0);
		expect(chance.probability).toBeLessThanOrEqual(1);
	});

	it('picks the next question: an unseen one first', async () => {
		stubApi(routes());
		const progress = store();
		await progress.load();
		const picked = progress.next('practice');
		expect(NW_IDS).toContain(picked);
		expect(['1', '2']).not.toContain(picked);
		expect(NW_IDS).toContain(progress.next('weak'));
	});
});

describe('progress store offline', () => {
	beforeEach(() => localStorage.clear());

	afterEach(() => {
		for (const pinia of pinias.splice(0)) disposePinia(pinia);
	});

	it('grades an answer locally, remembers it at once and sends it once with its own id and time', async () => {
		const calls = stubApi({...routes(), 'POST /api/answers': {correct: false, correctIndex: 0}});
		const progress = store();
		await progress.load();
		const before = Date.now();
		expect(await progress.record('5', 3, 'weak')).toEqual({correct: false, correctIndex: questionById.get('5')!.correct});
		expect(progress.answers.at(-1)).toMatchObject({questionId: '5', correct: questionById.get('5')!.correct === 3});
		await progress.flush();
		const posts = calls.filter((call) => call.method === 'POST');
		expect(posts).toHaveLength(1);
		expect(posts[0].body).toMatchObject({questionId: '5', chosen: 3, source: 'weak', clientId: expect.stringMatching(/^[0-9a-f-]{36}$/)});
		expect(posts[0].body.answeredAt).toBeGreaterThanOrEqual(before);
		expect(readOutbox('u1')).toEqual([]);
	});

	it('keeps answers given offline, sends each once when the network is back, and keeps their order', async () => {
		let offline = true;
		const delivered: string[] = [];
		stubApi({
			...routes(),
			'POST /api/answers': (body: {questionId: string}) => {
				if (offline) return down();
				delivered.push(body.questionId);
				return {correct: true, correctIndex: 0};
			}
		});
		const progress = store();
		await progress.load();
		await progress.record('5', 0, 'practice');
		await progress.record('6', 1, 'practice');
		await progress.flush();
		expect(progress.summary.seen).toBe(4);
		expect(readOutbox('u1').map((item) => (item.body as {questionId: string}).questionId)).toEqual(['5', '6']);
		offline = false;
		online.value = false;
		await nextTick();
		online.value = true;
		await vi.waitFor(() => expect(readOutbox('u1')).toEqual([]));
		expect(delivered).toEqual(['5', '6']);
	});

	it('survives a reload: pending answers are counted again and sent', async () => {
		stubApi({...routes(), 'POST /api/answers': down});
		const first = store();
		await first.load();
		await first.record('5', 0, 'practice');
		const calls = stubApi(routes());
		const second = store();
		await second.load();
		expect(second.answers.map((answer) => answer.questionId)).toEqual(['1', '2', '5']);
		await second.flush();
		expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
		expect(readOutbox('u1')).toEqual([]);
	});

	it.each([[500], [401], [429], [408]])('keeps an answer queued after a %i', async (status) => {
		stubApi({...routes(), 'POST /api/answers': fail(status), 'POST /api/auth/refresh': fail(401)});
		const progress = store();
		await progress.load();
		await progress.record('5', 0, 'practice');
		await progress.flush();
		expect(readOutbox('u1')).toHaveLength(1);
	});

	it('drops an answer the server refuses for good, so it cannot block the queue', async () => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const calls = stubApi({...routes(), 'POST /api/answers': (body: {questionId: string}) => (body.questionId === '5' ? fail(400) : {correct: true, correctIndex: 0})});
		const progress = store();
		await progress.load();
		await progress.record('5', 0, 'practice');
		await progress.record('6', 0, 'practice');
		await progress.flush();
		expect(readOutbox('u1')).toEqual([]);
		expect(calls.filter((call) => call.method === 'POST')).toHaveLength(2);
		expect(logged).toHaveBeenCalled();
	});

	it('loads from the device only when the api cannot be reached', async () => {
		stubApi(routes());
		const online = store();
		await online.load();
		await online.record('5', 0, 'practice');
		stubApi({...routes(), 'GET /api/answers': down});
		const offline = store();
		await offline.load();
		expect(offline.loaded).toBe(true);
		expect(offline.seed).toBe(42);
		expect(offline.answers.map((answer) => answer.questionId)).toEqual(['1', '2', '5']);
		expect(offline.exams).toHaveLength(1);
		stubApi({...routes(), 'GET /api/answers': fail(503)});
		const behindProxy = store();
		await behindProxy.load();
		expect(behindProxy.answers).toHaveLength(3);
		stubApi({...routes(), 'GET /api/answers': fail(403)});
		await expect(store().load()).rejects.toMatchObject({status: 403});
	});

	it('does not use a snapshot of another user or none at all', async () => {
		saveSnapshot({me: {id: 'u2', email: 'other@example.com'}, answers: [], seed: 1, exams: []});
		stubApi({...routes(), 'GET /api/answers': down});
		const progress = store();
		await expect(progress.load()).rejects.toBeInstanceOf(TypeError);
		expect(progress.loaded).toBe(false);
	});

	it('saves a snapshot after loading', async () => {
		stubApi(routes());
		await store().load();
		expect(loadSnapshot('u1')).toMatchObject({seed: 42, me: {id: 'u1'}});
	});

	it('still sends an answer when the device cannot store the queue', async () => {
		const calls = stubApi(routes());
		const progress = store();
		await progress.load();
		const blocked = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		await progress.record('5', 0, 'practice');
		blocked.mockRestore();
		await vi.waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1));
	});

	it('does not send the same answer again and again when it cannot be taken off the queue', async () => {
		const calls = stubApi(routes());
		const progress = store();
		await progress.load();
		enqueue('u1', {id: 'stuck', path: '/api/answers', body: {questionId: '5', chosen: 0, answeredAt: 1}});
		const stuck = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		await progress.flush();
		stuck.mockRestore();
		expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
	});

	it('queues an exam when the server is behind a failing proxy, and refuses to lose it when the device is full', async () => {
		stubApi({...routes(), 'POST /api/exams/9/finish': fail(502)});
		const progress = store();
		await progress.load();
		await progress.finishExam(9, NW_IDS.slice(0, 33), new Map(), 123);
		expect(readOutbox('u1')[0].body).toMatchObject({finishedAt: 123});
		stubApi({...routes(), 'POST /api/exams/8/finish': down});
		const blocked = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		await expect(progress.finishExam(8, NW_IDS.slice(0, 33), new Map())).rejects.toBeInstanceOf(TypeError);
		blocked.mockRestore();
	});

	it('lets a send in progress finish before it resets, even without browser locks', async () => {
		vi.stubGlobal('navigator', {});
		const order: string[] = [];
		let release: () => void = () => undefined;
		const slow = new Promise<void>((resolve) => {
			release = resolve;
		});
		stubApi({
			...routes(),
			'POST /api/answers': () => slow.then(() => order.push('answer')),
			'DELETE /api/progress': () => order.push('reset')
		});
		const progress = store();
		await progress.load();
		await progress.record('5', 0, 'practice');
		const resetting = progress.reset();
		release();
		await resetting;
		expect(order).toEqual(['answer', 'reset']);
	});

	it('forgets queued answers when the progress is reset', async () => {
		stubApi({...routes(), 'POST /api/answers': down, 'DELETE /api/progress': {success: true}});
		const progress = store();
		await progress.load();
		await progress.record('5', 0, 'practice');
		await progress.reset();
		expect(readOutbox('u1')).toEqual([]);
	});

	it('starts an exam with 30 general and 3 state questions', async () => {
		stubApi({'POST /api/exams': {id: 9, startedAt: 1}});
		const exam = await store().startExam();
		expect(exam.id).toBe(9);
		expect(exam.startedAt).toBe(1);
		expect(exam.questionIds).toHaveLength(EXAM.total);
		expect(exam.questionIds.filter((id) => idNumber(id)?.part === 'state')).toHaveLength(EXAM.state);
	});

	it('submits an exam, keeps the answers locally and refreshes the history', async () => {
		const result = {score: 1, passed: false, wrong: []};
		const calls = stubApi({...routes(), 'POST /api/exams/9/finish': result});
		const progress = store();
		await progress.load();
		const ids = NW_IDS.slice(0, 33);
		const outcome = await progress.finishExam(9, ids, new Map([['1', 3]]));
		expect(outcome).toEqual(result);
		const post = calls.find((call) => call.method === 'POST')!;
		expect(post.body).toMatchObject({questionIds: ids, answers: [{questionId: '1', chosen: 3}], finishedAt: expect.any(Number)});
		expect(progress.answers.at(-1)).toMatchObject({questionId: '1', correct: true});
		expect(calls.filter((call) => call.path === '/api/exams' && call.method === 'GET')).toHaveLength(2);
		expect(readOutbox('u1')).toEqual([]);
	});

	it('records a wrong exam answer as wrong', async () => {
		stubApi({...routes(), 'POST /api/exams/9/finish': {score: 0, passed: false, wrong: []}});
		const progress = store();
		await progress.load();
		await progress.finishExam(9, NW_IDS.slice(0, 33), new Map([['1', 0]]));
		expect(progress.answers.at(-1)).toMatchObject({questionId: '1', correct: false});
	});

	it('finishes an exam offline with the local score and sends it when the network is back', async () => {
		let offline = true;
		const calls = stubApi({...routes(), 'POST /api/exams/9/finish': () => (offline ? down() : {score: 1, passed: false, wrong: []})});
		const progress = store();
		await progress.load();
		const ids = NW_IDS.slice(0, 33);
		const outcome = await progress.finishExam(9, ids, new Map([['1', questionById.get('1')!.correct]]));
		expect(outcome).toMatchObject({score: 1, passed: false});
		expect(outcome.wrong).toHaveLength(32);
		expect(outcome.wrong[0]).toEqual({questionId: '2', correctIndex: questionById.get('2')!.correct});
		expect(progress.answers.at(-1)).toMatchObject({questionId: '1', correct: true});
		expect(readOutbox('u1')).toHaveLength(1);
		offline = false;
		await progress.flush();
		expect(readOutbox('u1')).toEqual([]);
		expect(calls.filter((call) => call.path === '/api/exams' && call.method === 'GET')).toHaveLength(2);
	});

	it('counts the answers of a queued exam again after a reload', async () => {
		stubApi({...routes(), 'POST /api/exams/9/finish': down});
		const first = store();
		await first.load();
		await first.finishExam(9, NW_IDS.slice(0, 33), new Map([['3', 0]]));
		stubApi(routes());
		const second = store();
		await second.load();
		expect(second.answers.map((answer) => answer.questionId)).toEqual(['1', '2', '3']);
	});

	it('shows the score when the server took the exam but the history cannot be reloaded', async () => {
		let exams = 0;
		stubApi({...routes(), 'GET /api/exams': () => (exams++ ? down() : []), 'POST /api/exams/9/finish': {score: 30, passed: true, wrong: []}});
		const progress = store();
		await progress.load();
		expect(await progress.finishExam(9, NW_IDS.slice(0, 33), new Map())).toMatchObject({score: 30, passed: true});
		expect(readOutbox('u1')).toEqual([]);
	});

	it('dates the answers of an exam with the device clock, not the server one', async () => {
		stubApi({...routes(), 'POST /api/exams/9/finish': down});
		const now = vi.spyOn(Date, 'now').mockReturnValue(5000);
		const progress = store();
		await progress.load();
		await progress.finishExam(9, NW_IDS.slice(0, 33), new Map([['3', 0]]), 42);
		now.mockReturnValue(9000);
		expect(progress.answers.at(-1)).toMatchObject({questionId: '3', answeredAt: 5000});
		const reloaded = store();
		reloaded.loaded = false;
		await reloaded.load();
		expect(reloaded.answers.at(-1)).toMatchObject({questionId: '3', answeredAt: 5000});
		vi.restoreAllMocks();
	});

	it('does not queue an exam the server refuses', async () => {
		stubApi({...routes(), 'POST /api/exams/9/finish': fail(409)});
		const progress = store();
		await progress.load();
		await expect(progress.finishExam(9, NW_IDS.slice(0, 33), new Map())).rejects.toMatchObject({status: 409});
		expect(readOutbox('u1')).toEqual([]);
		expect(progress.answers).toHaveLength(2);
	});

	it('keeps the history it has when it cannot be refreshed after sending an exam', async () => {
		let exams = 0;
		stubApi({...routes(), 'GET /api/exams': () => (exams++ ? down() : [{id: 7, startedAt: 1, finishedAt: 2, score: 20, passed: true}]), 'POST /api/exams/9/finish': down});
		const progress = store();
		await progress.load();
		await progress.finishExam(9, NW_IDS.slice(0, 33), new Map());
		stubApi({...routes(), 'GET /api/exams': down, 'POST /api/exams/9/finish': {score: 0, passed: false, wrong: []}});
		await progress.flush();
		expect(readOutbox('u1')).toEqual([]);
		expect(progress.exams).toHaveLength(1);
	});

	it('resets the progress and fetches a fresh seed', async () => {
		let seed = 42;
		const calls = stubApi({...routes(), 'DELETE /api/progress': {success: true}, 'GET /api/seed': () => ({seed: seed++})});
		const progress = store();
		await progress.load();
		await progress.reset();
		expect(calls.some((call) => call.method === 'DELETE' && call.path === '/api/progress')).toBe(true);
		expect(progress.answers).toEqual([]);
		expect(progress.exams).toEqual([]);
		expect(progress.seed).toBe(43);
		expect(loadSnapshot('u1')?.seed).toBe(43);
	});
});

describe('progress store retries', () => {
	beforeEach(() => localStorage.clear());

	afterEach(() => {
		for (const pinia of pinias.splice(0)) disposePinia(pinia);
	});

	it('says it is syncing while the queue is being sent or the progress is being reset', async () => {
		const gate = {release: (_response: unknown): void => undefined};
		vi.stubGlobal(
			'fetch',
			vi.fn((url: string, init?: RequestInit) => {
				if (init?.method === 'DELETE') return new Promise((resolve) => (gate.release = resolve));
				return Promise.resolve({ok: true, status: 200, statusText: 'OK', json: async () => (new URL(url).pathname === '/api/seed' ? {seed: 1} : {})});
			})
		);
		const progress = store();
		expect(progress.syncing).toBe(false);
		enqueue('u1', {id: 'a1', path: '/api/answers', body: {clientId: 'a1', questionId: '1', chosen: 0, source: 'practice', answeredAt: 1}});
		const sending = progress.flush();
		expect(progress.syncing).toBe(true);
		await sending;
		expect(progress.syncing).toBe(false);
		const resetting = progress.reset();
		expect(progress.syncing).toBe(true);
		await vi.waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/progress'), expect.objectContaining({method: 'DELETE'})));
		gate.release({ok: true, status: 200, statusText: 'OK', json: async () => ({})});
		await resetting;
		expect(progress.syncing).toBe(false);
	});
	it('keeps sending the answers behind one that always fails with a server error', async () => {
		const delivered: string[] = [];
		stubApi({
			...routes(),
			'POST /api/answers': (body: {questionId: string}) => {
				if (body.questionId === '5') return fail(500);
				delivered.push(body.questionId);
				return {correct: true, correctIndex: 0};
			}
		});
		const progress = store();
		await progress.load();
		await progress.record('5', 0, 'practice');
		await progress.record('6', 0, 'practice');
		await progress.flush();
		expect(delivered).toEqual(['6']);
		expect(readOutbox('u1').map((item) => (item.body as {questionId: string}).questionId)).toEqual(['5']);
	});

	it('sends the good answers between bad ones, because only errors in a row end a sync', async () => {
		const delivered: string[] = [];
		stubApi({
			...routes(),
			'POST /api/answers': (body: {questionId: string}) => {
				if (['5', '7', '9'].includes(body.questionId)) return fail(500);
				delivered.push(body.questionId);
				return {correct: true, correctIndex: 0};
			}
		});
		const progress = store();
		await progress.load();
		for (const id of ['5', '6', '7', '8', '9', '10']) await progress.record(id, 0, 'practice');
		await progress.flush();
		expect([...new Set(delivered)]).toEqual(['6', '8', '10']);
		expect(readOutbox('u1')).toHaveLength(3);
	});

	it('gives up a sync after three server errors in a row, and at once on a rate limit', async () => {
		const calls = stubApi({...routes(), 'POST /api/answers': fail(503)});
		const progress = store();
		await progress.load();
		for (const id of ['5', '6', '7', '8', '9']) await progress.record(id, 0, 'practice');
		await progress.flush();
		const before = calls.filter((call) => call.method === 'POST').length;
		await progress.flush();
		expect(calls.filter((call) => call.method === 'POST').length - before).toBe(3);
		expect(readOutbox('u1')).toHaveLength(5);
		const limited = stubApi({...routes(), 'POST /api/answers': fail(429)});
		await progress.flush();
		expect(limited.filter((call) => call.method === 'POST')).toHaveLength(1);
	});
});

describe('progress store state', () => {
	beforeEach(() => localStorage.clear());

	afterEach(() => {
		for (const pinia of pinias.splice(0)) disposePinia(pinia);
	});

	it('practises and examines only the questions of the chosen state, and keeps the answers of another', async () => {
		stubApi({...routes(), 'GET /api/answers': [serverAnswer('NW-1', true), serverAnswer('1', true)], 'POST /api/exams': {id: 9, startedAt: 1}});
		const progress = store();
		const auth = useAuthStore();
		auth.user = {id: 'u1', email: 'me@example.com', state: 'BY'};
		await progress.load();
		expect(progress.ids).toEqual(questionIds('BY'));
		expect(progress.summary.seen).toBe(1);
		expect(progress.rates().overall.total).toBe(1);
		for (let run = 0; run < 20; run += 1) expect(progress.next('practice').startsWith('NW-')).toBe(false);
		const exam = await progress.startExam();
		expect(exam.questionIds.filter((id) => idNumber(id)?.part === 'state').every((id) => id.startsWith('BY-'))).toBe(true);
		auth.user = {id: 'u1', email: 'me@example.com', state: 'NW'};
		expect(progress.summary.seen).toBe(2);
		expect(progress.rates().overall.total).toBe(2);
		await nextTick();
		expect(loadSnapshot('u1')?.me.state).toBe('NW');
	});
});
