import {mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia} from 'pinia';

import i18n from '@/lib/i18n';
import {questionPath} from '@/lib/paths';
import {questionById} from '@/lib/questions';
import PublicState from '@/views/PublicState.vue';

const mountPage = (slug: string) => mount(PublicState, {props: {slug}, global: {plugins: [createPinia(), i18n], stubs: {RouterLink: RouterLinkStub}}});

describe('PublicState', () => {
	it('names the state and lists its 10 questions, each linking to its own page', () => {
		const wrapper = mountPage('nordrhein-westfalen');
		expect(wrapper.find('h1').text()).toBe('Einbürgerungstest Nordrhein-Westfalen');
		expect(wrapper.find('.lead').text()).toBe(
			'Im Test für Nordrhein-Westfalen kommen 3 Fragen aus dieser Liste und 30 allgemeine Fragen dran. Hier stehen alle 10 Landesfragen.'
		);
		const rows = wrapper.findAll('tbody tr');
		expect(rows.map((row) => row.find('.id').text())).toEqual(Array.from({length: 10}, (_, index) => `NW-${index + 1}`));
		expect(rows[0].findComponent<typeof RouterLinkStub>('a').props('to')).toBe(questionPath(questionById.get('NW-1')!));
		expect(rows[0].find('a').text()).toBe(questionById.get('NW-1')!.text);
	});

	it('says for the Saarland, not for Saarland', () => {
		expect(mountPage('saarland').find('.lead').text()).toContain('Im Test für das Saarland kommen');
	});

	it('offers free practice under the intro and at the end, and no second link to all questions', () => {
		const wrapper = mountPage('bayern');
		const starts = wrapper.findAllComponents<typeof RouterLinkStub>('.start');
		expect(starts.map((link) => [link.text(), link.props('to')])).toEqual([
			['Kostenlos üben', '/p/login'],
			['Kostenlos üben', '/p/login']
		]);
		expect(wrapper.find('.all').exists()).toBe(false);
	});

	it('shows the path from the start page to the state', () => {
		const crumbs = mountPage('bayern').find('.crumbs');
		expect(crumbs.findComponent<typeof RouterLinkStub>('a').props('to')).toBe('/');
		expect(crumbs.find('[aria-current="page"]').text()).toBe('Bayern');
	});
});
