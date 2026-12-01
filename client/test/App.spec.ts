import {config, flushPromises, mount} from '@vue/test-utils';
import {createPinia, setActivePinia} from 'pinia';
import {nextTick} from 'vue';
import {createMemoryHistory, createRouter} from 'vue-router';

import App from '@/App.vue';
import i18n from '@/lib/i18n';
import {outdated} from '@/lib/worker';
import {useAuthStore} from '@/stores/auth';

config.global.plugins = [];

const view = {template: '<p class="view" />'};
const mounted: {unmount: () => void}[] = [];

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
	const wrapper = mount(App, {global: {plugins: [router, i18n, pinia]}});
	mounted.push(wrapper);
	return Object.assign(wrapper, {router});
}

describe('App', () => {
	afterEach(() => {
		mounted.splice(0).forEach((wrapper) => wrapper.unmount());
		outdated.value = false;
		vi.unstubAllGlobals();
	});

	it('renders the routed page', async () => {
		const wrapper = await mountAt('/');
		expect(wrapper.find('.view').exists()).toBe(true);
	});

	it('shows the footer on every page', async () => {
		const wrapper = await mountAt('/');
		expect(wrapper.find('footer').exists()).toBe(true);
	});

	it('shows no footer before the first page has resolved', () => {
		const router = createRouter({history: createMemoryHistory(), routes: [{path: '/', component: view}]});
		const pinia = createPinia();
		setActivePinia(pinia);
		const wrapper = mount(App, {global: {plugins: [router, i18n, pinia]}});
		mounted.push(wrapper);
		expect(wrapper.find('footer').exists()).toBe(false);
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

	it('reloads into the new build as soon as it takes over, but waits until the exam is left', async () => {
		const reload = vi.fn();
		vi.stubGlobal('location', {reload});
		const exam = await mountAt('/p/pruefung');
		outdated.value = true;
		await nextTick();
		expect(reload).not.toHaveBeenCalled();
		await exam.router.push('/p/login');
		await nextTick();
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('reloads at once when the page is already outdated outside the exam', async () => {
		const reload = vi.fn();
		vi.stubGlobal('location', {reload});
		outdated.value = true;
		await mountAt('/p/login');
		expect(reload).toHaveBeenCalled();
	});
});
