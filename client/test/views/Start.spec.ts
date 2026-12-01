import {config, flushPromises, mount, RouterLinkStub} from '@vue/test-utils';
import {nextTick} from 'vue';

import {signedIn, stubApi} from '../_helpers/api';
import i18n from '@/lib/i18n';
import {useAuthStore} from '@/stores/auth';
import Start from '@/views/Start.vue';

config.global.plugins = [];

describe('Start', () => {
	it('shows the landing page to a visitor and the overview once she is signed in', async () => {
		stubApi({'GET /api/answers': [], 'GET /api/seed': {seed: 1}, 'GET /api/exams': []});
		const pinia = signedIn();
		const auth = useAuthStore();
		const user = auth.user!;
		auth.user = null;
		const wrapper = mount(Start, {global: {plugins: [pinia, i18n], stubs: {RouterLink: RouterLinkStub}}});
		expect(wrapper.find('.lead').exists()).toBe(true);
		auth.user = user;
		await nextTick();
		await flushPromises();
		expect(wrapper.find('.lead').exists()).toBe(false);
		expect(wrapper.find('.practice').exists()).toBe(true);
	});
});
