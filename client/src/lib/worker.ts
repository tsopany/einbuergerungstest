import {ref} from 'vue';

export const waiting = ref<ServiceWorker | null>(null);

const CHECK_EVERY_MS = 60 * 60 * 1000;

export async function registerWorker(): Promise<void> {
	if (!globalThis.navigator?.serviceWorker) return;
	const registration = await navigator.serviceWorker.register('/sw.js');
	const check = (): void => {
		waiting.value = navigator.serviceWorker.controller ? registration.waiting : null;
	};
	check();
	registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', check));
	setInterval(() => void registration.update().catch(() => undefined), CHECK_EVERY_MS);
}

export function applyUpdate(): void {
	navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {once: true});
	waiting.value?.postMessage('skipWaiting');
}
