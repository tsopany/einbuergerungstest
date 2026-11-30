import {config, mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia, setActivePinia} from 'pinia';

import i18n from '@/lib/i18n';
import {useAuthStore} from '@/stores/auth';
import Questions from '@/views/Questions.vue';

config.global.plugins = [];

function mountList(state?: 'BY') {
	const pinia = createPinia();
	setActivePinia(pinia);
	if (state) useAuthStore().user = {id: 'u1', email: 'me@example.com', state};
	return mount(Questions, {global: {plugins: [pinia, i18n], stubs: {RouterLink: RouterLinkStub}}});
}
const ids = (wrapper: ReturnType<typeof mountList>): string[] => wrapper.findAll('.id').map((cell) => cell.text());

describe('Questions', () => {
	it('lists the 310 questions with id and text, each linking to its page', () => {
		const wrapper = mountList();
		const all = ids(wrapper);
		expect(all).toHaveLength(310);
		expect(all[0]).toBe('1');
		expect(all.at(-1)).toBe('NW-10');
		expect(wrapper.find('.count').text()).toBe('310 von 310 Fragen');
		expect(
			wrapper
				.findAllComponents(RouterLinkStub)
				.find((link) => link.classes('text'))
				?.props('to')
		).toBe('/p/frage/1');
		expect(wrapper.find('.text').text()).toContain('offen etwas gegen die Regierung sagen');
	});

	it('finds a question by its text or by one of its answers, ignoring case and umlauts', async () => {
		const wrapper = mountList();
		await wrapper.find('.search').setValue('MEINUNGSFREIHEIT');
		expect(ids(wrapper)).toContain('1');
		expect(ids(wrapper).length).toBeLessThan(310);
		await wrapper.find('.search').setValue('regierung sagen');
		expect(ids(wrapper)).toContain('1');
		await wrapper.find('.search').setValue('buerger');
		const typedWithUe = ids(wrapper);
		expect(typedWithUe.length).toBeGreaterThan(1);
		await wrapper.find('.search').setValue('Bürger');
		expect(ids(wrapper)).toEqual(typedWithUe);
	});

	it('finds a question by its number, and a decomposed umlaut like a normal one', async () => {
		const wrapper = mountList();
		await wrapper.find('.search').setValue('NW-8');
		expect(ids(wrapper)).toEqual(['NW-8']);
		await wrapper.find('.search').setValue('130');
		expect(ids(wrapper)).toContain('130');
		await wrapper.find('.search').setValue('Bu\u0308rger');
		const composed = ids(wrapper);
		await wrapper.find('.search').setValue('Bürger');
		expect(composed.length).toBeGreaterThan(1);
		expect(ids(wrapper)).toEqual(composed);
	});

	it.each([
		['strasse', '14'],
		['Straße', '14'],
		['laender', '64'],
		['Länder', '64'],
		['oeffentlich', '19'],
		['Öffentlich', '19']
	])('finds %s by the spelling with ss, ae or oe as well as with ß, ä or ö', async (term, id) => {
		const wrapper = mountList();
		await wrapper.find('.search').setValue(term);
		expect(ids(wrapper)).toContain(id);
	});

	it('announces the result count', () => {
		expect(mountList().find('.count').attributes('role')).toBe('status');
	});

	it('lists the questions of the chosen state, not of the default one', () => {
		const all = ids(mountList('BY'));
		expect(all).toHaveLength(310);
		expect(all.at(-1)).toBe('BY-10');
		expect(all.some((id) => id.startsWith('NW-'))).toBe(false);
	});

	it('needs every word and says so when nothing matches', async () => {
		const wrapper = mountList();
		await wrapper.find('.search').setValue('meinungsfreiheit xyzzy');
		expect(wrapper.find('.none').text()).toBe('Keine Frage gefunden.');
		expect(wrapper.find('table').exists()).toBe(false);
		expect(wrapper.find('.count').text()).toBe('0 von 310 Fragen');
		await wrapper.find('.search').setValue('');
		expect(ids(wrapper)).toHaveLength(310);
	});
});
