import {mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia} from 'pinia';

import i18n from '@/lib/i18n';
import Landing from '@/views/Landing.vue';

const push = vi.fn();

vi.mock('vue-router', async (original) => ({...(await original<typeof import('vue-router')>()), useRouter: () => ({push})}));

const mountPage = () => mount(Landing, {global: {plugins: [createPinia(), i18n], stubs: {RouterLink: RouterLinkStub}}});

describe('Landing', () => {
	it('says what the test is: 33 questions, 60 minutes, pass mark 17, 300 general and 10 questions per state', () => {
		const wrapper = mountPage();
		expect(wrapper.find('h1').text()).toBe('Einbürgerungstest online üben');
		expect(wrapper.find('.lead').text()).toBe(
			'Der Einbürgerungstest hat 33 Fragen, dauert 60 Minuten und ist mit 17 richtigen Antworten bestanden. Der Katalog hat 300 allgemeine Fragen und 10 Fragen für jedes Bundesland.'
		);
	});

	it('sends the visitor to the login and to the question catalogue', () => {
		const wrapper = mountPage();
		expect(wrapper.findComponent<typeof RouterLinkStub>('.start').props('to')).toBe('/p/login');
		expect(wrapper.find('.start').text()).toBe('Kostenlos üben');
		expect(wrapper.findComponent<typeof RouterLinkStub>('.all').props('to')).toBe('/fragen');
	});

	it('keeps the show button off until a state is chosen', async () => {
		const wrapper = mountPage();
		expect(wrapper.find('.show').attributes('disabled')).toBeDefined();
		await wrapper.find('.state-pick').setValue('/bundesland/bayern');
		expect(wrapper.find('.show').attributes('disabled')).toBeUndefined();
	});

	it('lets the visitor pick a state and goes to its page', async () => {
		const wrapper = mountPage();
		expect(wrapper.find('.state-jump span').text()).toBe('Dein Bundesland:');
		const options = wrapper.findAll('.state-pick option');
		expect(options).toHaveLength(17);
		expect([options[0].text(), options[0].attributes('value')]).toEqual(['Auswählen', '']);
		expect([options[10].text(), options[10].attributes('value')]).toEqual(['Nordrhein-Westfalen', '/bundesland/nordrhein-westfalen']);
		await wrapper.find('.state-pick').setValue('/bundesland/bayern');
		expect(push).not.toHaveBeenCalled();
		await wrapper.find('.state-jump').trigger('submit');
		expect(push).toHaveBeenCalledWith('/bundesland/bayern');
	});

	it('explains how the trainer works in four numbered steps, the last about offline use', () => {
		const steps = mountPage().findAll('ol.how li');
		expect(steps).toHaveLength(4);
		expect(steps[3].text()).toContain('offline');
	});
});
