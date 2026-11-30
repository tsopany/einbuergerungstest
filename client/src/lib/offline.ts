import {isDemo} from '@/lib/demo';
import type {Me} from '@/stores/auth';
import type {ExamRow} from '@/stores/progress';
import type {Answer} from '#shared/state';

export interface Snapshot {
	me: Me;
	answers: Answer[];
	seed: number;
	exams: ExamRow[];
	savedAt: number;
}

export interface OutboxItem {
	id: string;
	path: string;
	body: unknown;
	at?: number;
}

const LAST = 'offline:last';
const LOGOUT = 'offline:logout';
const snapshotKey = (user: string): string => `offline:${user}`;
const outboxKey = (user: string): string => `outbox:${user}`;

function read(key: string): unknown {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return null;
	}
}

function write(key: string, value: unknown): boolean {
	if (isDemo()) return false;
	try {
		localStorage.setItem(key, JSON.stringify(value));
		return true;
	} catch {
		return false;
	}
}

export const newId = (): string =>
	globalThis.crypto.randomUUID?.() ??
	'10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (digit) =>
		(Number(digit) ^ (globalThis.crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(digit) / 4)))).toString(16)
	);

function remove(key: string): void {
	try {
		localStorage.removeItem(key);
	} catch {
		return;
	}
}

const isSnapshot = (value: unknown, user: string): value is Snapshot => {
	const snapshot = value as Snapshot | null;
	return (
		snapshot !== null &&
		typeof snapshot === 'object' &&
		snapshot.me?.id === user &&
		typeof snapshot.me.email === 'string' &&
		Array.isArray(snapshot.answers) &&
		Array.isArray(snapshot.exams) &&
		Number.isFinite(snapshot.seed) &&
		Number.isFinite(snapshot.savedAt)
	);
};

export function loadSnapshot(user: string): Snapshot | null {
	const snapshot = read(snapshotKey(user));
	return isSnapshot(snapshot, user) ? snapshot : null;
}

export function saveSnapshot(snapshot: Omit<Snapshot, 'savedAt'>): void {
	write(snapshotKey(snapshot.me.id), {...snapshot, savedAt: Date.now()});
	write(LAST, snapshot.me.id);
}

export function storedUser(): Me | null {
	const user = read(LAST);
	return typeof user === 'string' ? (loadSnapshot(user)?.me ?? null) : null;
}

export const markLogout = (): boolean => write(LOGOUT, true);
export const pendingLogout = (): boolean => read(LOGOUT) === true;
export const clearLogout = (): void => remove(LOGOUT);

export const forgetOwner = (): void => remove(LAST);

export function forgetSnapshot(user: string): void {
	remove(snapshotKey(user));
	forgetOwner();
}

export function forgetUser(user: string): void {
	remove(snapshotKey(user));
	remove(outboxKey(user));
	forgetOwner();
}

const isItem = (item: unknown): item is OutboxItem => typeof (item as OutboxItem)?.id === 'string' && typeof (item as OutboxItem).path === 'string';

export function readOutbox(user: string): OutboxItem[] {
	const items = read(outboxKey(user));
	return Array.isArray(items) ? items.filter(isItem) : [];
}

export const enqueue = (user: string, item: OutboxItem): boolean => write(outboxKey(user), [...readOutbox(user), item]);

export const dequeue = (user: string, id: string): boolean =>
	write(
		outboxKey(user),
		readOutbox(user).filter((item) => item.id !== id)
	);

export const clearOutbox = (user: string): void => remove(outboxKey(user));
