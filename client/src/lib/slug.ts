import {questions} from '@/lib/questions';
import {fold} from '@/lib/search';
import type {Question} from '#shared/question';
import {STATES, type StateCode} from '#shared/ids';

const MAX = 60;

export function slugify(text: string): string {
	const slug = fold(text)
		.text.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
	if (slug.length <= MAX) return slug;
	return slug[MAX] === '-' ? slug.slice(0, MAX) : slug.slice(0, MAX).replace(/-[^-]*$/, '');
}

export const questionSlug = (question: Question): string => `${question.id.toLowerCase()}-${slugify(question.text)}`;

export const stateSlug = (name: string): string => slugify(name);

export const questionBySlug: ReadonlyMap<string, Question> = new Map(questions.map((question) => [questionSlug(question), question]));

export const stateBySlug: ReadonlyMap<string, StateCode> = new Map(STATES.map((state) => [stateSlug(state.name), state.code]));
