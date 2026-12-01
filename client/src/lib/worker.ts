import {ref} from 'vue';

export const outdated = ref(false);

const CHECK_EVERY_MS = 60 * 60 * 1000;

export async function registerWorker(): Promise<void> {
	const sw = globalThis.navigator?.serviceWorker;
	if (!sw) return;
	let current = sw.controller;
	sw.addEventListener('controllerchange', () => {
		if (current) outdated.value = true;
		current = sw.controller;
	});
	const registration = await sw.register('/sw.js');
	setInterval(() => void registration.update().catch(() => undefined), CHECK_EVERY_MS);
}
