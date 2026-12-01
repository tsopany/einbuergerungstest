import {mount, RouterLinkStub} from '@vue/test-utils';

import AppFooter from '@/components/AppFooter.vue';
import i18n from '@/lib/i18n';

describe('AppFooter', () => {
	const mountFooter = () => mount(AppFooter, {global: {plugins: [i18n], stubs: {RouterLink: RouterLinkStub}}});

	it('links the 16 states under Landesfragen, separated by dots', () => {
		const footer = mountFooter();
		const block = footer.find('.footer-states');
		expect(block.find('.footer-title').text()).toBe('Landesfragen');
		const links = footer.findAllComponents(RouterLinkStub).slice(0, 16);
		expect(links).toHaveLength(16);
		expect([links[0].text(), links[0].props('to')]).toEqual(['Baden-Württemberg', '/bundesland/baden-wuerttemberg']);
		expect(links[9].props('to')).toBe('/bundesland/nordrhein-westfalen');
		expect(block.findAll('.sep')).toHaveLength(15);
	});

	it('links the Impressum and the Datenschutz', () => {
		const links = mountFooter().findAllComponents(RouterLinkStub).slice(16);
		expect(links.map((link) => [link.text(), link.props('to')])).toEqual([
			['Impressum', '/impressum#impressum'],
			['Datenschutz', '/impressum#datenschutz'],
			['Alle Fragen', '/fragen']
		]);
	});
});
