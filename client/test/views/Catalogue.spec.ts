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
		const links = wrapper.findAllComponents<typeof RouterLinkStub>('.pager.pages a');
		expect(links).toHaveLength(15);
		expect(links.map((link) => link.props('to')).slice(0, 3)).toEqual(['/fragen', '/fragen/seite/2', '/fragen/seite/3']);
		expect(wrapper.findAll('.pager [aria-current="page"]').map((link) => link.text())).toEqual(['3']);
	});

	it('gives small screens a short pager with back, the page and next, and no back on the first or next on the last page', () => {
		const middle = mountPage('3').find('.pager.compact');
		expect(middle.findComponent<typeof RouterLinkStub>('.prev').props('to')).toBe('/fragen/seite/2');
		expect(middle.findComponent<typeof RouterLinkStub>('.next').props('to')).toBe('/fragen/seite/4');
		expect(middle.find('.mono').text()).toBe('Seite 3 von 15');
		const first = mountPage('1').find('.pager.compact');
		expect(first.find('.prev').classes()).toContain('off');
		expect(first.find('.prev').element.tagName).toBe('SPAN');
		const last = mountPage('15').find('.pager.compact');
		expect(last.find('.next').classes()).toContain('off');
		expect(last.findComponent<typeof RouterLinkStub>('.prev').props('to')).toBe('/fragen/seite/14');
	});
});
