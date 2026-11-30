import {config, flushPromises, mount} from '@vue/test-utils';
import {createMemoryHistory, createRouter} from 'vue-router';

import {fail, signedIn, stubApi} from '../_helpers/api';
import i18n from '@/lib/i18n';
import {online} from '@/lib/online';
import {useAuthStore} from '@/stores/auth';
import State from '@/views/State.vue';

config.global.plugins = [];

async function mountAt(path: string, routes: Record<string, unknown>) {
	const calls = stubApi(routes);
	const pinia = signedIn();
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [
			{path: '/p/bundesland', component: State},
			{path: '/:p(.*)*', component: {template: '<div />'}}
		]
	});
	await router.push(path);
	const wrapper = mount(State, {global: {plugins: [pinia, router, i18n]}});
	return {wrapper, calls, router, auth: useAuthStore()};
}

describe('State', () => {
	afterEach(() => {
		online.value = true;
	});

	it('lists the 16 states', async () => {
		const {wrapper} = await mountAt('/p/bundesland', {});
		const names = wrapper.findAll('.choice').map((button) => button.text());
		expect(names).toHaveLength(16);
		expect(names[0]).toBe('Baden-Württemberg');
		expect(names).toContain('Thüringen');
	});

	it('saves the choice and goes on to where she was going', async () => {
		const {wrapper, calls, router, auth} = await mountAt('/p/bundesland?next=/p/pruefung', {'PUT /api/me/state': {state: 'BY'}});
		await wrapper.find('.choice.BY').trigger('click');
		await flushPromises();
		expect(calls[0]).toMatchObject({method: 'PUT', path: '/api/me/state', body: {state: 'BY'}});
		expect(auth.user?.state).toBe('BY');
		expect(router.currentRoute.value.path).toBe('/p/pruefung');
	});

	it.each([[''], ['//evil.example'], ['https://evil.example']])('goes home when the target is %j', async (next) => {
		const {wrapper, router} = await mountAt(`/p/bundesland?next=${encodeURIComponent(next)}`, {'PUT /api/me/state': {state: 'HH'}});
		await wrapper.find('.choice.HH').trigger('click');
		await flushPromises();
		expect(router.currentRoute.value.path).toBe('/');
	});

	it('says so and stays when the choice cannot be saved', async () => {
		const {wrapper, router, auth} = await mountAt('/p/bundesland', {'PUT /api/me/state': fail(500)});
		await wrapper.find('.choice.BY').trigger('click');
		await flushPromises();
		expect(wrapper.find('.err').exists()).toBe(true);
		expect(auth.user?.state).toBeUndefined();
		expect(router.currentRoute.value.path).toBe('/p/bundesland');
	});

	it('cannot choose while offline', async () => {
		online.value = false;
		const {wrapper} = await mountAt('/p/bundesland', {});
		expect(wrapper.find('.offline-note').exists()).toBe(true);
		expect(wrapper.find('.choice').attributes('disabled')).toBeDefined();
	});
});
