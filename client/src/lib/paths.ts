import {PAGE_SIZE, questions} from '@/lib/questions';
import {questionSlug, stateSlug} from '@/lib/slug';
import type {Question} from '#shared/question';
import {GENERAL_COUNT, STATES} from '#shared/ids';

export const LIST_PAGES = Math.ceil(GENERAL_COUNT / PAGE_SIZE);

export const questionPath = (question: Question): string => `/fragen/${questionSlug(question)}`;

export const statePath = (name: string): string => `/bundesland/${stateSlug(name)}`;

export const listPath = (page: number): string => (page === 1 ? '/fragen' : `/fragen/seite/${page}`);

export const publicPaths = (): string[] => [
	'/',
	'/impressum',
	...Array.from({length: LIST_PAGES}, (_, index) => listPath(index + 1)),
	...STATES.map((state) => statePath(state.name)),
	...questions.map(questionPath)
];
