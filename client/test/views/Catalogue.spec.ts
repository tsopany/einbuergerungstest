import {mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia} from 'pinia';

import i18n from '@/lib/i18n';
import {questionPath} from '@/lib/paths';
import {questionById} from '@/lib/questions';
import Catalogue from '@/views/Catalogue.vue';

const mountPage = (page?: string) => mount(Catalogue, {props: {page}, global: {plugins: [createPinia(), i18n], stubs: {RouterLink: RouterLinkStub}}});

describe('Catalogue', () => {
	it('lists the first 20 general questions, each linking to its own page', () => {
		const wrapper = mountPage();
		expect(wrapper.find('h1').text()).toBe('Alle 300 Fragen zum Einbürgerungstest');
		const rows = wrapper.findAll('tbody tr');
		expect(rows).toHaveLength(20);
		expect(rows[0].find('.id').text()).toBe('1');
		expect(rows[19].find('.id').text()).toBe('20');
		const link = rows[0].findComponent<typeof RouterLinkStub>('a');
		expect(link.props('to')).toBe(questionPath(questionById.get('1')!));
		expect(link.text()).toBe(questionById.get('1')!.text);
	});

	it('shows the page that was asked for', () => {
		const rows = mountPage('15').findAll('tbody tr');
		expect(rows.map((row) => row.find('.id').text())).toEqual(Array.from({length: 20}, (_, index) => String(281 + index)));
		expect(mountPage('2').find('.page-info').text()).toBe('Seite 2 von 15');
	});

	it('links every page, marks the current one and points the first page at /fragen', () => {
		const wrapper = mountPage('3');
		const links = wrapper.findAllComponents<typeof RouterLinkStub>('.pager a');
		expect(links).toHaveLength(15);
		expect(links.map((link) => link.props('to')).slice(0, 3)).toEqual(['/fragen', '/fragen/seite/2', '/fragen/seite/3']);
		expect(wrapper.findAll('.pager [aria-current="page"]').map((link) => link.text())).toEqual(['3']);
	});
});
