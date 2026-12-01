import {mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia} from 'pinia';

import i18n from '@/lib/i18n';
import {COMPANY, CONTACT_EMAIL} from '@/lib/legal';
import Impressum from '@/views/Impressum.vue';

const mountPage = () => mount(Impressum, {global: {plugins: [createPinia(), i18n], stubs: {RouterLink: RouterLinkStub}}});

describe('Impressum', () => {
	it('names the operator, its register numbers, its representative, the e-mail and the source of the questions', () => {
		const wrapper = mountPage();
		const text = wrapper.find('#impressum').text();
		expect(text).toContain(`${COMPANY.name}, ${COMPANY.city}, ${COMPANY.country}`);
		expect(text).toContain('Eingetragen im serbischen Handelsregister APR (Agentur für Wirtschaftsregister):');
		expect(wrapper.findAll('#impressum li').map((item) => item.text())).toEqual([
			`Matični broj (Handelsregisternummer) ${COMPANY.registry}`,
			`PIB (Steuernummer) ${COMPANY.tax}`
		]);
		expect(text).toContain(`Vertreten durch: ${COMPANY.director} (Direktor)`);
		expect(text).toContain('BAMF');
	});

	it('links the e-mail address in the Impressum', () => {
		const link = mountPage().find('#impressum .mail');
		expect(link.attributes('href')).toBe(`mailto:${CONTACT_EMAIL}`);
		expect(link.text()).toBe(CONTACT_EMAIL);
	});

	it('shows every privacy section under the datenschutz anchor and a mailto link only on the contact section', () => {
		const wrapper = mountPage();
		expect(wrapper.find('h1').text()).toBe('Impressum');
		expect(wrapper.findAll('.section').map((section) => section.attributes('data-section'))).toEqual(['who', 'data', 'processors', 'retention', 'rights', 'contact']);
		expect(wrapper.findAll('.contact')).toHaveLength(1);
		expect(wrapper.find('.contact').attributes('href')).toBe(`mailto:${CONTACT_EMAIL}`);
		expect(wrapper.find('#datenschutz h2').text()).toBe('Datenschutz');
	});

	it('names Tsopany DOO as the controller', () => {
		expect(mountPage().find('[data-section="who"]').text()).toContain(`${COMPANY.name}, siehe Impressum oben`);
	});
});
