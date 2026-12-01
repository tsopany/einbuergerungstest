import {config, flushPromises, mount} from '@vue/test-utils';
import {createPinia, setActivePinia} from 'pinia';
import {nextTick} from 'vue';
import {createMemoryHistory, createRouter} from 'vue-router';

import App from '@/App.vue';
import i18n from '@/lib/i18n';
import {waiting} from '@/lib/worker';
import {useAuthStore} from '@/stores/auth';

config.global.plugins = [];

const view = {template: '<p class="view" />'};

async function mountAt(path: string) {
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [
			{path: '/', component: view, meta: {auth: true}},
			{path: '/p/login', component: view},
			{path: '/p/pruefung', name: 'exam', component: view}
		]
	});
	await router.push(path);
	const pinia = createPinia();
	setActivePinia(pinia);
	return Object.assign(mount(App, {global: {plugins: [router, i18n, pinia]}}), {router});
}

describe('App', () => {
	afterEach(() => {
		waiting.value = null;
		vi.unstubAllGlobals();
	});

	it('renders the routed page', async () => {
		const wrapper = await mountAt('/');
		expect(wrapper.find('.view').exists()).toBe(true);
		expect(wrapper.find('.update').exists()).toBe(false);
	});

	it('shows the footer on every page', async () => {
		const wrapper = await mountAt('/');
		expect(wrapper.find('footer').exists()).toBe(true);
	});

	it('shows no footer before the first page has resolved', () => {
		const router = createRouter({history: createMemoryHistory(), routes: [{path: '/', component: view}]});
		const pinia = createPinia();
		setActivePinia(pinia);
		expect(
			mount(App, {global: {plugins: [router, i18n, pinia]}})
				.find('footer')
				.exists()
		).toBe(false);
	});

	it('lifts the footer above the update button while an update waits', async () => {
		vi.stubGlobal('navigator', {serviceWorker: {addEventListener: vi.fn()}});
		const wrapper = await mountAt('/');
		expect(wrapper.find('footer').classes()).not.toContain('lifted');
		waiting.value = {postMessage: vi.fn()} as unknown as ServiceWorker;
		await nextTick();
		expect(wrapper.find('footer').classes()).toContain('lifted');
	});

	it('sends her to sign in when the session ends on a page that needs it', async () => {
		const wrapper = await mountAt('/');
		const auth = useAuthStore();
		auth.user = {id: 'u1', email: 'me@example.com'};
		await nextTick();
		auth.user = null;
		await flushPromises();
		expect(wrapper.router.currentRoute.value.path).toBe('/p/login');
		expect(wrapper.router.currentRoute.value.query.next).toBe('/');
	});

	it('offers to reload when a new version is waiting, but never on the exam page', async () => {
		const sw = {postMessage: vi.fn()};
		const reload = vi.fn();
		vi.stubGlobal('location', {reload});
		vi.stubGlobal('navigator', {serviceWorker: {addEventListener: vi.fn()}});
		waiting.value = sw as unknown as ServiceWorker;
		const wrapper = await mountAt('/');
		await nextTick();
		expect(wrapper.find('.update').text()).toBe('Neue Version – neu laden');
		await wrapper.find('.update').trigger('click');
		expect(sw.postMessage).toHaveBeenCalledWith('skipWaiting');
		const exam = await mountAt('/p/pruefung');
		expect(exam.find('.update').exists()).toBe(false);
		expect(exam.find('footer').classes()).not.toContain('lifted');
	});
});
