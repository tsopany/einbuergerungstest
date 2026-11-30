import {config, flushPromises, mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia, setActivePinia} from 'pinia';

import {fail, serverAnswer, signedIn, stubApi} from '../_helpers/api';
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
	it('lists the 310 questions with id and text, none expanded', () => {
		const wrapper = mountList();
		expect(wrapper.find('.load-failed').exists()).toBe(false);
		expect(wrapper.find('.state-select span').text()).toBe('Fragen anzeigen für');
		const all = ids(wrapper);
		expect(all).toHaveLength(310);
		expect(all[0]).toBe('1');
		expect(all.at(-1)).toBe('NW-10');
		expect(wrapper.find('.count').text()).toBe('310 von 310 Fragen');
		expect(wrapper.find('.detail').exists()).toBe(false);
		expect(wrapper.find('.text').text()).toContain('offen etwas gegen die Regierung sagen');
	});

	it('opens a question to show its answers and a way to answer it, one at a time', async () => {
		const wrapper = mountList();
		const first = wrapper.findAll('.item')[0];
		await first.find('.text').trigger('click');
		expect(first.find('.text').attributes('aria-expanded')).toBe('true');
		const detail = wrapper.find('.detail');
		const answers = detail.findAll('.answers li');
		expect(answers).toHaveLength(4);
		expect(answers.map((li) => li.text())).toContain('hier Meinungsfreiheit gilt.');
		expect(answers.every((li) => li.classes().length === 0)).toBe(true);
		expect(first.find('.text').attributes('aria-controls')).toBe(detail.attributes('id'));
		expect(detail.find('.correct').exists()).toBe(false);
		expect(detail.find('.mark').exists()).toBe(false);
		expect(detail.text()).not.toContain('richtig');
		const link = detail.findComponent(RouterLinkStub);
		expect(link.props('to')).toBe('/p/frage/1');
		expect(link.text()).toBe('Beantworten');
		await wrapper.findAll('.item')[1].find('.text').trigger('click');
		expect(wrapper.findAll('.detail')).toHaveLength(1);
		expect(wrapper.find('.detail .answers').exists()).toBe(true);
		expect(wrapper.findAll('.item')[0].find('.text').attributes('aria-expanded')).toBe('false');
		await wrapper.findAll('.item')[1].find('.text').trigger('click');
		expect(wrapper.find('.detail').exists()).toBe(false);
	});

	it('shows the pictures of a picture question and has no pictures of its own in the question when the answers are pictures', async () => {
		const wrapper = mountList();
		await wrapper.find('.search').setValue('Welches Wappen');
		const item = wrapper.findAll('.item').find((row) => row.find('.id').text() === 'NW-1');
		if (!item) throw new Error('NW-1 not listed');
		await item.find('.text').trigger('click');
		expect(wrapper.findAll('.detail .answers.pictures img')).toHaveLength(4);
		expect(wrapper.findAll('.detail > td > .question-image')).toHaveLength(0);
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

	it('shows the questions of another state without changing her own state', async () => {
		const wrapper = mountList('BY');
		await wrapper.find('.state-select select').setValue('HH');
		const all = ids(wrapper);
		expect(all).toHaveLength(310);
		expect(all.at(-1)).toBe('HH-10');
		expect(wrapper.find('.count').text()).toBe('310 von 310 Fragen');
		expect(useAuthStore().user?.state).toBe('BY');
		await wrapper.find('.search').setValue('Hamburg');
		expect(ids(wrapper).some((id) => id.startsWith('HH-'))).toBe(true);
	});

	it('shows how she did on each question in the last column', async () => {
		stubApi({
			'GET /api/answers': [serverAnswer('1', true, 1), serverAnswer('1', true, 2), serverAnswer('2', true, 1), serverAnswer('2', false, 2), serverAnswer('NW-1', true, 1)],
			'GET /api/seed': {seed: 1},
			'GET /api/exams': []
		});
		const pinia = signedIn();
		const wrapper = mount(Questions, {global: {plugins: [pinia, i18n], stubs: {RouterLink: RouterLinkStub}}});
		await flushPromises();
		const row = (id: string) => wrapper.findAll('tbody tr').find((entry) => entry.find('.id').text() === id)!;
		expect(wrapper.find('th.progress-cell').text()).toBe('Dein Stand');
		expect(row('1').find('.rate').text()).toBe('2/2');
		expect(row('1').find('.status').text()).toBe('Unsicher');
		expect(row('1').find('.status').classes()).toContain('in-progress');
		expect(row('2').find('.rate').text()).toBe('1/2');
		expect(row('3').find('.unseen').text()).toBe('–');
		expect(row('NW-1').find('.rate').text()).toBe('1/1');
	});

	it('calls a question mastered after four right answers in a row', async () => {
		stubApi({
			'GET /api/answers': [1, 2, 3, 4].map((at) => serverAnswer('1', true, at)),
			'GET /api/seed': {seed: 1},
			'GET /api/exams': []
		});
		const wrapper = mount(Questions, {global: {plugins: [signedIn(), i18n], stubs: {RouterLink: RouterLinkStub}}});
		await flushPromises();
		expect(wrapper.find('.status').text()).toBe('Gemeistert');
		expect(wrapper.find('.status').classes()).toContain('mastered');
	});

	it('still lists the questions when her progress cannot be loaded', async () => {
		localStorage.clear();
		stubApi({'GET /api/answers': fail(500)});
		const wrapper = mount(Questions, {global: {plugins: [signedIn(), i18n], stubs: {RouterLink: RouterLinkStub}}});
		await flushPromises();
		expect(ids(wrapper)).toHaveLength(310);
		expect(wrapper.find('.unseen').exists()).toBe(true);
		expect(wrapper.find('.load-failed').attributes('role')).toBe('alert');
		expect(wrapper.find('.load-failed').text()).toBe('Dein Fortschritt konnte nicht geladen werden.');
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
