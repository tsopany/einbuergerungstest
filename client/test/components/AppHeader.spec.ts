import {config, flushPromises, mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia, setActivePinia} from 'pinia';
import {createMemoryHistory, createRouter} from 'vue-router';

import AppHeader from '@/components/AppHeader.vue';
import i18n from '@/lib/i18n';
import {online} from '@/lib/online';
import {theme} from '@/lib/theme';
import {useAuthStore} from '@/stores/auth';

config.global.plugins = [];

function mountHeader() {
	const pinia = createPinia();
	setActivePinia(pinia);
	const router = createRouter({history: createMemoryHistory(), routes: [{path: '/:p(.*)*', component: {template: '<div />'}}]});
	const wrapper = mount(AppHeader, {attachTo: document.body, global: {plugins: [pinia, router, i18n], stubs: {RouterLink: RouterLinkStub}}});
	return {wrapper, auth: useAuthStore(), router};
}

describe('AppHeader', () => {
	afterEach(() => {
		online.value = true;
	});

	it('shows an offline badge only while the device is offline', async () => {
		const {wrapper} = mountHeader();
		expect(wrapper.find('.offline').exists()).toBe(false);
		online.value = false;
		await wrapper.vm.$nextTick();
		expect(wrapper.find('.offline').text()).toBe('Offline');
	});

	it('offers sign-in to a visitor', () => {
		const {wrapper} = mountHeader();
		expect(wrapper.find('.signin').exists()).toBe(true);
		expect(wrapper.find('.signout').exists()).toBe(false);
		expect(wrapper.find('.settings').exists()).toBe(false);
		expect(wrapper.find('.questions').exists()).toBe(false);
		const links = wrapper.findAllComponents(RouterLinkStub).filter((link) => !link.classes('brand'));
		expect(links.map((link) => [link.text(), link.props('to')])).toEqual([
			['Alle Fragen', '/fragen'],
			['Anmelden', '/p/login']
		]);
		expect(wrapper.find('.signin').classes()).toContain('primary');
		expect(wrapper.find('.impressum').exists()).toBe(false);
	});

	it('offers sign-out to a signed-in user and returns to the login page', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true, status: 200, statusText: 'OK', json: async () => ({success: true})}));
		const {wrapper, auth, router} = mountHeader();
		auth.user = {id: 'u1', email: 'me@example.com'};
		await wrapper.vm.$nextTick();
		expect(wrapper.find('.signin').exists()).toBe(false);
		expect(wrapper.find('.settings').exists()).toBe(true);
		expect(wrapper.find('.questions').exists()).toBe(true);
		expect(
			wrapper
				.findAllComponents(RouterLinkStub)
				.find((link) => link.classes('questions'))
				?.props('to')
		).toBe('/p/fragen');
		expect(
			wrapper
				.findAllComponents(RouterLinkStub)
				.find((link) => link.classes('settings'))
				?.props('to')
		).toBe('/p/einstellungen');
		expect(wrapper.find('.who').text()).toBe('me@example.com');
		auth.user = {id: 'u1', email: 'me@example.com', name: 'Ada'};
		await wrapper.vm.$nextTick();
		expect(wrapper.find('.who').text()).toBe('Ada');
		await wrapper.find('.signout').trigger('click');
		await flushPromises();
		expect(auth.user).toBeNull();
		expect(router.currentRoute.value.fullPath).toBe('/p/login');
	});

	it('says so in the demo', () => {
		vi.stubEnv('VITE_DEMO', 'true');
		const {wrapper} = mountHeader();
		expect(wrapper.text()).toContain('Demo: nichts wird gespeichert');
		vi.unstubAllEnvs();
		vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8115');
	});

	it('toggles the theme with its own button in the bar', async () => {
		theme.value = 'light';
		const {wrapper} = mountHeader();
		expect(wrapper.find('.tools .theme').exists()).toBe(true);
		await wrapper.find('.theme').trigger('click');
		expect(theme.value).toBe('dark');
	});

	it('opens and closes the menu with its button, and closes it when a link is chosen', async () => {
		const {wrapper, auth} = mountHeader();
		auth.user = {id: 'u1', email: 'me@example.com'};
		await wrapper.vm.$nextTick();
		const toggle = wrapper.find('.menu-toggle');
		expect(toggle.attributes('aria-expanded')).toBe('false');
		expect(toggle.attributes('aria-controls')).toBe(wrapper.find('nav').attributes('id'));
		expect(wrapper.find('nav').classes()).not.toContain('open');
		await toggle.trigger('click');
		expect(toggle.attributes('aria-expanded')).toBe('true');
		expect(wrapper.find('nav').classes()).toContain('open');
		await wrapper.find('.settings').trigger('click');
		expect(wrapper.find('nav').classes()).not.toContain('open');
		await toggle.trigger('click');
		await toggle.trigger('click');
		expect(toggle.attributes('aria-expanded')).toBe('false');
	});

	it('closes the menu on Escape, on a tap outside the header and on the brand link, not on a tap inside', async () => {
		const {wrapper, auth} = mountHeader();
		auth.user = {id: 'u1', email: 'me@example.com'};
		await wrapper.vm.$nextTick();
		const toggle = wrapper.find('.menu-toggle');
		const isOpen = () => wrapper.find('nav').classes().includes('open');
		await toggle.trigger('click');
		document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
		await wrapper.vm.$nextTick();
		expect(isOpen()).toBe(false);
		expect(document.activeElement).toBe(toggle.element);
		await toggle.trigger('click');
		document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));
		await wrapper.vm.$nextTick();
		expect(isOpen()).toBe(false);
		await toggle.trigger('click');
		await wrapper.find('.who').trigger('pointerdown');
		expect(isOpen()).toBe(true);
		await wrapper.find('.brand').trigger('click');
		expect(isOpen()).toBe(false);
	});

	it('covers the page behind the open menu, closes on a tap on the cover and on a route change', async () => {
		const {wrapper, router} = mountHeader();
		const toggle = wrapper.find('.menu-toggle');
		expect(wrapper.find('.menu-scrim').exists()).toBe(false);
		await toggle.trigger('click');
		await wrapper.find('.menu-scrim').trigger('click');
		expect(wrapper.find('.menu-scrim').exists()).toBe(false);
		await toggle.trigger('click');
		await router.push('/fragen');
		await flushPromises();
		expect(wrapper.find('nav').classes()).not.toContain('open');
	});

	it('shows one demo note and not the demo user as well', async () => {
		vi.stubEnv('VITE_DEMO', 'true');
		const {wrapper, auth} = mountHeader();
		auth.user = {id: 'demo', email: 'demo@example.com', name: 'Demo'};
		await wrapper.vm.$nextTick();
		expect(wrapper.findAll('.demo-banner')).toHaveLength(1);
		expect(wrapper.find('.who').exists()).toBe(false);
		expect(wrapper.text().match(/Demo/g)).toHaveLength(1);
		vi.unstubAllEnvs();
		vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8115');
	});
});
