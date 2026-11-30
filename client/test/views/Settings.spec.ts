import {config, flushPromises, mount, RouterLinkStub} from '@vue/test-utils';
import {createMemoryHistory, createRouter} from 'vue-router';

import {fail, signedIn, stubApi} from '../_helpers/api';
import i18n from '@/lib/i18n';
import {online} from '@/lib/online';
import {shuffleAnswers} from '@/lib/order';
import {useAuthStore} from '@/stores/auth';
import Settings from '@/views/Settings.vue';

config.global.plugins = [];

async function mountSettings(routes: Record<string, unknown>) {
	const calls = stubApi(routes);
	const pinia = signedIn();
	const router = createRouter({history: createMemoryHistory(), routes: [{path: '/:p(.*)*', component: {template: '<div />'}}]});
	await router.push('/p/einstellungen');
	const wrapper = mount(Settings, {global: {plugins: [pinia, router, i18n], stubs: {RouterLink: RouterLinkStub}}});
	return {wrapper, calls, router, auth: useAuthStore()};
}

describe('Settings', () => {
	it('names the account and asks before anything is deleted', async () => {
		const {wrapper, calls} = await mountSettings({});
		expect(wrapper.find('.account').text()).toBe('Angemeldet als me@example.com');
		await wrapper.find('.reset .ask').trigger('click');
		expect(wrapper.find('.reset').text()).toContain('Das lässt sich nicht rückgängig machen');
		await wrapper.find('.reset .no').trigger('click');
		expect(wrapper.find('.reset .ask').exists()).toBe(true);
		expect(calls).toEqual([]);
	});

	it('changes the state and says so when that fails, putting the old one back', async () => {
		const {wrapper, calls, auth} = await mountSettings({'PUT /api/me/state': (body: {state: string}) => (body.state === 'HH' ? fail(500) : {state: body.state})});
		auth.user = {id: 'u1', email: 'me@example.com', state: 'NW'};
		await flushPromises();
		const select = wrapper.find('.state-select select');
		expect((select.element as HTMLSelectElement).value).toBe('NW');
		await select.setValue('BY');
		await flushPromises();
		expect(calls[0]).toMatchObject({method: 'PUT', path: '/api/me/state', body: {state: 'BY'}});
		expect(auth.user?.state).toBe('BY');
		expect(wrapper.find('.err').exists()).toBe(false);
		await select.setValue('HH');
		await flushPromises();
		expect(wrapper.find('.err').exists()).toBe(true);
		expect(auth.user?.state).toBe('BY');
		expect((select.element as HTMLSelectElement).value).toBe('BY');
	});

	it('switches answer shuffling on and off', async () => {
		const {wrapper} = await mountSettings({});
		const box = wrapper.find('.shuffle input');
		expect((box.element as HTMLInputElement).checked).toBe(false);
		await box.setValue(true);
		expect(shuffleAnswers.value).toBe(true);
		await box.setValue(false);
		expect(shuffleAnswers.value).toBe(false);
	});

	it('resets the progress after confirmation', async () => {
		const {wrapper, calls} = await mountSettings({'DELETE /api/progress': {success: true}, 'GET /api/seed': {seed: 5}});
		await wrapper.find('.reset .ask').trigger('click');
		await wrapper.find('.reset .yes').trigger('click');
		await flushPromises();
		expect(calls[0]).toMatchObject({method: 'DELETE', path: '/api/progress'});
		expect(wrapper.find('.done').text()).toContain('zurückgesetzt');
		expect(wrapper.find('.reset .ask').exists()).toBe(true);
	});

	it('says so when the reset fails and clears the message on the next try', async () => {
		const {wrapper} = await mountSettings({'DELETE /api/progress': fail(500)});
		await wrapper.find('.reset .ask').trigger('click');
		await wrapper.find('.reset .yes').trigger('click');
		await flushPromises();
		expect(wrapper.find('.err').exists()).toBe(true);
		expect(wrapper.find('.done').exists()).toBe(false);
		await wrapper.find('.delete .ask').trigger('click');
		expect(wrapper.find('.err').exists()).toBe(false);
	});

	it('deletes the account after confirmation and goes to the login page', async () => {
		const {wrapper, calls, router, auth} = await mountSettings({'DELETE /api/me': {success: true}});
		await wrapper.find('.delete .ask').trigger('click');
		expect(wrapper.find('.delete').text()).toContain('alle gespeicherten Daten');
		await wrapper.find('.delete .yes').trigger('click');
		await flushPromises();
		expect(calls[0]).toMatchObject({method: 'DELETE', path: '/api/me'});
		expect(auth.user).toBeNull();
		expect(router.currentRoute.value.fullPath).toBe('/p/login');
	});

	it('keeps the account and says so when the deletion fails', async () => {
		const {wrapper, router, auth} = await mountSettings({'DELETE /api/me': fail(500)});
		await wrapper.find('.delete .ask').trigger('click');
		await wrapper.find('.delete .yes').trigger('click');
		await flushPromises();
		expect(wrapper.find('.err').exists()).toBe(true);
		expect(auth.user).not.toBeNull();
		expect(router.currentRoute.value.fullPath).toBe('/p/einstellungen');
	});

	it('disables resetting and deleting while offline and says why', async () => {
		online.value = false;
		const {wrapper} = await mountSettings({});
		expect(wrapper.find('.offline-note').exists()).toBe(true);
		expect(wrapper.find('.reset .ask').attributes('disabled')).toBeDefined();
		expect(wrapper.find('.delete .ask').attributes('disabled')).toBeDefined();
		online.value = true;
		await flushPromises();
		expect(wrapper.find('.offline-note').exists()).toBe(false);
		expect(wrapper.find('.reset .ask').attributes('disabled')).toBeUndefined();
	});
});
