import {ref} from 'vue';

export const online = ref(globalThis.navigator?.onLine ?? true);

globalThis.addEventListener?.('online', () => (online.value = true));
globalThis.addEventListener?.('offline', () => (online.value = false));

export const exclusive = <T>(name: string, work: () => Promise<T>): Promise<T> => (globalThis.navigator?.locks ? globalThis.navigator.locks.request(name, work) : work());
