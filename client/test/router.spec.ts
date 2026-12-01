import {createPinia, setActivePinia} from 'pinia';
import type {RouteLocationNormalized} from 'vue-router';

import router, {requireAuth, routes, scrollBehavior} from '@/router';
import {online} from '@/lib/online';
import {useAuthStore} from '@/stores/auth';

describe('router', () => {
	it.each([
		['/', 'home'],
		['/p/login', 'login'],
		['/p/frage', 'question'],
		['/p/frage/NW-3', 'question'],
		['/p/pruefung', 'exam'],
		['/p/pruefung/7', 'exam-report'],
		['/p/einstellungen', 'settings'],
		['/p/bundesland', 'state'],
		['/p/fragen', 'questions'],
		['/impressum', 'impressum'],
		['/anything/else', 'not-found']
	])('resolves %s to %s', (path, name) => {
		expect(router.resolve(path).name).toBe(name);
	});

	it('keeps the catch-all last and the trainer pages protected', () => {
		expect(routes.at(-1)?.name).toBe('not-found');
		expect(routes.filter((route) => route.meta?.auth).map((route) => route.name)).toEqual(['home', 'question', 'exam', 'exam-report', 'settings', 'state', 'questions']);
		expect(router.resolve('/p/frage/NW-3').params).toEqual({id: 'NW-3'});
	});

	it('sends the old legal address to the Impressum and keeps the anchor', async () => {
		await router.push('/p/legal#datenschutz');
		expect(router.currentRoute.value.fullPath).toBe('/impressum#datenschutz');
		await router.push('/p/legal');
		expect(router.currentRoute.value.path).toBe('/impressum');
	});

	it('sends the old privacy anchor to the Datenschutz', async () => {
		await router.push('/p/legal#privacy');
		expect(router.currentRoute.value.fullPath).toBe('/impressum#datenschutz');
	});

	it('keeps the Impressum public', () => {
		expect(router.resolve('/impressum').meta.auth).toBeUndefined();
	});

	it('scrolls to the anchor of a hash and to the top otherwise', () => {
		expect(scrollBehavior({hash: '#datenschutz'} as RouteLocationNormalized)).toEqual({el: '#datenschutz'});
		expect(scrollBehavior({hash: ''} as RouteLocationNormalized)).toEqual({top: 0});
		const page = (hash: string) => ({path: '/impressum', hash}) as RouteLocationNormalized;
		expect(scrollBehavior(page(''), page('#datenschutz'))).toEqual({top: 0});
		const saved = {left: 0, top: 480};
		expect(scrollBehavior({hash: ''} as RouteLocationNormalized, {} as RouteLocationNormalized, saved)).toEqual(saved);
	});

	it('keeps the scroll position when only the query of the same page changes', () => {
		const list = (query: string) => ({path: '/p/fragen', hash: '', fullPath: `/p/fragen${query}`}) as RouteLocationNormalized;
		expect(scrollBehavior(list('?q=a'), list(''))).toBe(false);
		expect(scrollBehavior({path: '/', hash: ''} as RouteLocationNormalized, list(''))).toEqual({top: 0});
	});

	describe('requireAuth', () => {
		const protectedRoute = {meta: {auth: true}, fullPath: '/'} as unknown as RouteLocationNormalized;

		beforeEach(() => setActivePinia(createPinia()));

		it('lets public routes through without touching the session', async () => {
			const signIn = vi.spyOn(useAuthStore(), 'signIn');
			expect(await requireAuth({meta: {}} as unknown as RouteLocationNormalized)).toBe(true);
			expect(signIn).not.toHaveBeenCalled();
		});

		it('lets a signed-in user into protected routes', async () => {
			const auth = useAuthStore();
			auth.user = {id: 'u1', email: 'me@example.com'};
			const signIn = vi.spyOn(auth, 'signIn');
			expect(await requireAuth(protectedRoute)).toBe(true);
			expect(signIn).not.toHaveBeenCalled();
		});

		it('sends a user without a state to choose one first, and lets the picker itself through', async () => {
			const auth = useAuthStore();
			auth.user = {id: 'u1', email: 'me@example.com', state: null};
			expect(await requireAuth(protectedRoute)).toEqual({path: '/p/bundesland', query: {next: '/'}});
			expect(await requireAuth({meta: {auth: true, picker: true}, fullPath: '/p/bundesland'} as unknown as RouteLocationNormalized)).toBe(true);
			auth.user = {id: 'u1', email: 'me@example.com', state: 'BY'};
			expect(await requireAuth(protectedRoute)).toBe(true);
		});

		it('does not trap a user without a state offline, and treats an unknown state as the default one', async () => {
			const auth = useAuthStore();
			auth.user = {id: 'u1', email: 'me@example.com', state: null};
			online.value = false;
			expect(await requireAuth(protectedRoute)).toBe(true);
			online.value = true;
			auth.user = {id: 'u1', email: 'me@example.com'};
			expect(await requireAuth(protectedRoute)).toBe(true);
		});

		it('restores a session before deciding', async () => {
			vi.spyOn(useAuthStore(), 'signIn').mockResolvedValue({id: 'u1', email: 'me@example.com'});
			expect(await requireAuth(protectedRoute)).toBe(true);
		});

		it('sends visitors without a session to the login page and remembers where they were going', async () => {
			vi.spyOn(useAuthStore(), 'signIn').mockResolvedValue(null);
			expect(await requireAuth(protectedRoute)).toEqual({path: '/p/login', query: {next: '/'}});
		});
	});
});
