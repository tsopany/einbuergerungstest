import {ref} from 'vue';

import {random} from '@/lib/random';
import {isPictureOptions} from '@/lib/questions';
import {shuffle} from '#shared/rng';
import type {Question} from '#shared/question';

const KEY = 'shuffle-answers';

function stored(): boolean {
	try {
		return localStorage.getItem(KEY) !== 'off';
	} catch {
		return true;
	}
}

export const shuffleAnswers = ref(stored());

export function setShuffleAnswers(on: boolean): void {
	shuffleAnswers.value = on;
	try {
		localStorage.setItem(KEY, on ? 'on' : 'off');
	} catch {
		return;
	}
}

const isOrdered = (question: Question): boolean => isPictureOptions(question) || question.options.every((option) => /^\d+$/.test(option.trim()));

export function optionOrder(question: Question): number[] {
	const fixed = question.options.map((_, index) => index);
	return shuffleAnswers.value && !isOrdered(question) ? shuffle(fixed, random) : fixed;
}
