import {mount, RouterLinkStub} from '@vue/test-utils';

import AppFooter from '@/components/AppFooter.vue';
import i18n from '@/lib/i18n';

describe('AppFooter', () => {
	const mountFooter = () => mount(AppFooter, {global: {plugins: [i18n], stubs: {RouterLink: RouterLinkStub}}});

	it('links the Impressum and the Datenschutz', () => {
		const links = mountFooter().findAllComponents(RouterLinkStub);
		expect(links.map((link) => [link.text(), link.props('to')])).toEqual([
			['Impressum', '/impressum#impressum'],
			['Datenschutz', '/impressum#datenschutz'],
			['Alle Fragen', '/fragen']
		]);
	});
});
