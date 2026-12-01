import {defineStore} from 'pinia';
import {computed, ref, watch} from 'vue';

import {ApiError, unreachable} from '@/lib/api';
import {clearOutbox, dequeue, enqueue, loadSnapshot, newId, readOutbox, saveSnapshot, type OutboxItem} from '@/lib/offline';
import {exclusive, online} from '@/lib/online';
import {questionById} from '@/lib/questions';
import {random} from '@/lib/random';
import {useAuthStore} from '@/stores/auth';
import {buildExam, scoreExam} from '#shared/exam';
import {DEFAULT_STATE, questionIds} from '#shared/ids';
import {pickNext, type Mode} from '#shared/picker';
import {mulberry32} from '#shared/rng';
import {deriveStates, type Answer} from '#shared/state';
import {accuracy, readiness, summarize, weakest} from '#shared/stats';

export interface ExamRow {
	id: number;
	startedAt: number;
	finishedAt: number;
	score: number;
	passed: boolean;
}

export interface ExamResult {
	score: number;
	passed: boolean;
	wrong: {questionId: string; correctIndex: number}[];
}

const MAX_FAILURES = 3;
const OUTBOX_LOCK = 'einbuergerungstest-outbox';

interface AnswerBody {
	questionId: string;
	chosen: number;
	answeredAt: number;
}

interface ExamBody {
	answers: {questionId: string; chosen: number}[];
	finishedAt: number;
}

interface ServerAnswer extends Answer {
	chosen: number;
	source: string;
	examId: number | null;
}

export const useProgressStore = defineStore('progress', () => {
	const auth = useAuthStore();
	const answers = ref<Answer[]>([]);
	const seed = ref(0);
	const exams = ref<ExamRow[]>([]);
	const loaded = ref(false);
	const ids = computed(() => questionIds(auth.user?.state ?? DEFAULT_STATE));
	let loading: Promise<void> | null = null;
	let flushing: Promise<void> | null = null;
	const running = ref(0);
	const syncing = computed(() => running.value > 0);

	const track = <T>(work: Promise<T>): Promise<T> => {
		running.value += 1;
		return work.finally(() => {
			running.value -= 1;
		});
	};

	const userId = (): string => auth.user?.id ?? '';
	const keepsOnRetry = (error: unknown): boolean => unreachable(error) || (error instanceof ApiError && error.status === 401);

	function persist(): void {
		if (auth.user) saveSnapshot({me: auth.user, answers: answers.value, seed: seed.value, exams: exams.value});
	}

	const graded = (questionId: string, choice: number, answeredAt: number): Answer => ({questionId, correct: questionById.get(questionId)?.correct === choice, answeredAt});

	const pending = (): Answer[] =>
		readOutbox(userId()).flatMap((entry) => {
			const item = entry.body as AnswerBody | ExamBody;
			return 'answers' in item
				? item.answers.map((given) => graded(given.questionId, given.chosen, entry.at ?? Date.now()))
				: [graded(item.questionId, item.chosen, item.answeredAt)];
		});

	async function send(item: OutboxItem): Promise<'sent' | 'later' | 'stop'> {
		try {
			await auth.request(item.path, {method: 'POST', body: item.body});
		} catch (error) {
			if (error instanceof ApiError && error.status >= 500) return 'later';
			if (keepsOnRetry(error)) return 'stop';
			console.error('dropped from the outbox', item.id, error);
		}
		dequeue(userId(), item.id);
		return 'sent';
	}

	async function drain(): Promise<void> {
		let finished = false;
		let failures = 0;
		const tried = new Set<string>();
		const next = (): OutboxItem | undefined => readOutbox(userId()).find((entry) => !tried.has(entry.id));
		for (let item = next(); item; item = next()) {
			tried.add(item.id);
			const outcome = await send(item);
			failures = outcome === 'later' ? failures + 1 : 0;
			if (outcome === 'stop' || failures >= MAX_FAILURES) break;
			finished ||= outcome === 'sent' && item.path.endsWith('/finish');
		}
		if (finished) exams.value = await auth.request<ExamRow[]>('/api/exams').catch(() => exams.value);
		persist();
	}

	function flush(): Promise<void> {
		flushing ??= track(exclusive(OUTBOX_LOCK, drain)).finally(() => {
			flushing = null;
		});
		return flushing;
	}

	function load(): Promise<void> {
		if (loaded.value) return Promise.resolve();
		loading ??= Promise.all([auth.request<ServerAnswer[]>('/api/answers'), auth.request<{seed: number}>('/api/seed'), auth.request<ExamRow[]>('/api/exams')])
			.then(([storedAnswers, storedSeed, storedExams]) => {
				answers.value = [...storedAnswers.map(({questionId, correct, answeredAt}) => ({questionId, correct, answeredAt})), ...pending()];
				seed.value = storedSeed.seed;
				exams.value = storedExams;
			})
			.catch((error) => {
				const snapshot = unreachable(error) ? loadSnapshot(userId()) : null;
				if (!snapshot) throw error;
				({answers: answers.value, seed: seed.value, exams: exams.value} = snapshot);
			})
			.then(() => {
				loaded.value = true;
				persist();
				void flush();
			})
			.finally(() => {
				loading = null;
			});
		return loading;
	}

	const states = computed(() => deriveStates(answers.value));
	const summary = computed(() => summarize(ids.value, states.value));
	const weakestIds = computed(() => weakest(ids.value, states.value));
	const rates = () => {
		const own = new Set(ids.value);
		return accuracy(
			answers.value.filter((answer) => own.has(answer.questionId)),
			Date.now()
		);
	};
	const readinessNow = () => readiness(ids.value, answers.value, mulberry32(Math.floor(random() * 2 ** 32)));

	const next = (mode: Mode): string => pickNext({ids: ids.value, answers: answers.value, seed: seed.value, now: Date.now(), rng: random, mode});

	async function record(questionId: string, chosen: number, mode: Mode) {
		const correctIndex = questionById.get(questionId)!.correct;
		const correct = chosen === correctIndex;
		const answeredAt = Date.now();
		const clientId = newId();
		const item = {id: clientId, path: '/api/answers', body: {clientId, questionId, chosen, source: mode, answeredAt}};
		answers.value.push({questionId, correct, answeredAt});
		if (!enqueue(userId(), item)) void auth.request(item.path, {method: 'POST', body: item.body}).catch(() => undefined);
		persist();
		void flush();
		return {correct, correctIndex};
	}

	async function startExam() {
		const {id, startedAt} = await auth.request<{id: number; startedAt: number}>('/api/exams', {method: 'POST'});
		return {id, startedAt, questionIds: buildExam(ids.value, random)};
	}

	async function finishExam(id: number, questionIds: string[], chosen: ReadonlyMap<string, number>, finishedAt = Date.now()): Promise<ExamResult> {
		const submitted = [...chosen].map(([questionId, choice]) => ({questionId, chosen: choice}));
		const answeredAt = Date.now();
		const item = {id: `exam-${id}`, path: `/api/exams/${id}/finish`, body: {questionIds, answers: submitted, finishedAt}, at: answeredAt};
		const local = scoreExam(
			questionIds.map((questionId) => questionById.get(questionId)!),
			chosen
		);
		let result: ExamResult = {
			score: local.score,
			passed: local.passed,
			wrong: local.wrong.map((questionId) => ({questionId, correctIndex: questionById.get(questionId)!.correct}))
		};
		let confirmed = true;
		try {
			result = await auth.request<ExamResult>(item.path, {method: 'POST', body: item.body});
		} catch (error) {
			if (!unreachable(error) || !enqueue(userId(), item)) throw error;
			confirmed = false;
		}
		for (const given of submitted) answers.value.push(graded(given.questionId, given.chosen, answeredAt));
		if (confirmed) exams.value = await auth.request<ExamRow[]>('/api/exams').catch(() => exams.value);
		persist();
		return result;
	}

	async function wipe(): Promise<void> {
		await flushing?.catch(() => undefined);
		await exclusive(OUTBOX_LOCK, async () => {
			await auth.request('/api/progress', {method: 'DELETE'});
			clearOutbox(userId());
		});
		answers.value = [];
		exams.value = [];
		seed.value = (await auth.request<{seed: number}>('/api/seed')).seed;
		persist();
	}

	const reset = (): Promise<void> => track(wipe());

	watch(
		() => auth.user?.state,
		() => {
			if (loaded.value) persist();
		}
	);

	watch(online, (now) => {
		if (now && loaded.value) void flush();
	});

	return {answers, seed, exams, loaded, ids, load, states, summary, weakestIds, rates, readinessNow, next, record, startExam, finishExam, reset, flush, syncing};
});
