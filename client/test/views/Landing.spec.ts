import {mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia} from 'pinia';

import i18n from '@/lib/i18n';
import Landing from '@/views/Landing.vue';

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

	it('links all 16 states', () => {
		const links = mountPage().findAllComponents<typeof RouterLinkStub>('.states a');
		expect(links).toHaveLength(16);
		expect(links[0].props('to')).toBe('/bundesland/baden-wuerttemberg');
		expect(links[0].text()).toBe('Baden-Württemberg');
		expect(links[9].props('to')).toBe('/bundesland/nordrhein-westfalen');
	});

	it('explains how the trainer works in three steps', () => {
		expect(mountPage().findAll('.how li')).toHaveLength(3);
	});
});
