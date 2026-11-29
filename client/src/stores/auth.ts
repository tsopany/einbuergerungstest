import {defineStore} from 'pinia';
import {ref, watch} from 'vue';

import {api, ApiError, unreachable} from '@/lib/api';
import {clearLogout, forgetOwner, forgetSnapshot, forgetUser, markLogout, pendingLogout, storedUser} from '@/lib/offline';
import {exclusive, online} from '@/lib/online';
import type {StateCode} from '#shared/ids';

export interface Me {
	id: string;
	email: string;
	name?: string | null;
	state?: StateCode | null;
}

export const useAuthStore = defineStore('auth', () => {
	const token = ref<string | null>(null);
	const user = ref<Me | null>(null);
	let inflight: Promise<boolean> | null = null;

	const exchange = (): Promise<boolean> =>
		api<{accessToken: string}>('/api/auth/refresh', {method: 'POST'})
			.then((response) => {
				token.value = response.accessToken;
				return true;
			})
			.catch((error) => {
				token.value = null;
				if (error instanceof ApiError && error.status === 401) return false;
				throw error;
			});

	function refresh(): Promise<boolean> {
		inflight ??= exclusive('einbuergerungstest-refresh', exchange).finally(() => {
			inflight = null;
		});
		return inflight;
	}

	function expire(): never {
		user.value = null;
		throw new ApiError(401, 'Not signed in');
	}

	async function withToken<T>(call: (_token: string | null) => Promise<T>): Promise<T> {
		if (!token.value && !(await refresh())) return expire();
		try {
			return await call(token.value);
		} catch (error) {
			if (!(error instanceof ApiError) || error.status !== 401) throw error;
			if (!(await refresh())) return expire();
			return call(token.value);
		}
	}

	const request = <T>(path: string, options: {method?: string; body?: unknown} = {}): Promise<T> => withToken((current) => api<T>(path, {...options, token: current}));

	async function settleLogout(): Promise<boolean> {
		if (!pendingLogout()) return true;
		try {
			await api('/api/auth/logout', {method: 'POST'});
		} catch (error) {
			if (unreachable(error)) return false;
		}
		clearLogout();
		return true;
	}

	async function signIn(): Promise<Me | null> {
		if (!(await settleLogout())) return null;
		try {
			if (!(await refresh())) {
				forgetOwner();
				return null;
			}
			user.value = await request<Me>('/api/me');
		} catch (error) {
			if (!unreachable(error)) throw error;
			user.value = storedUser();
		}
		return user.value;
	}

	async function signOut(): Promise<void> {
		await api('/api/auth/logout', {method: 'POST'}).catch(markLogout);
		if (user.value) forgetSnapshot(user.value.id);
		token.value = null;
		user.value = null;
	}

	async function setState(state: StateCode): Promise<void> {
		await request('/api/me/state', {method: 'PUT', body: {state}});
		if (user.value) user.value = {...user.value, state};
	}

	async function deleteAccount(): Promise<void> {
		await request('/api/me', {method: 'DELETE'});
		if (user.value) forgetUser(user.value.id);
		token.value = null;
		user.value = null;
	}

	watch(online, (now) => {
		if (now) void settleLogout();
	});

	return {token, user, refresh, request, signIn, signOut, deleteAccount, settleLogout, setState};
});
