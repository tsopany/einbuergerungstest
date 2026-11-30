import {config, flushPromises, mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia, setActivePinia} from 'pinia';
import {createMemoryHistory, createRouter} from 'vue-router';

import {fail, serverAnswer, signedIn, stubApi} from '../_helpers/api';
import i18n from '@/lib/i18n';
import {useAuthStore} from '@/stores/auth';
import Questions from '@/views/Questions.vue';

config.global.plugins = [];

async function mountWith(pinia: ReturnType<typeof createPinia>, path = '/p/fragen') {
	const router = createRouter({history: createMemoryHistory(), routes: [{path: '/p/fragen', component: Questions}]});
	await router.push(path);
	const wrapper = mount(Questions, {global: {plugins: [pinia, i18n, router], stubs: {RouterLink: RouterLinkStub}}});
	return Object.assign(wrapper, {router});
}

async function mountList(state?: 'BY', path = '/p/fragen') {
	const pinia = createPinia();
	setActivePinia(pinia);
	if (state) useAuthStore().user = {id: 'u1', email: 'me@example.com', state};
	return mountWith(pinia, path);
}
const general = (wrapper: Awaited<ReturnType<typeof mountList>>): string[] =>
	wrapper
		.findAll('table')[0]
		.findAll('.id')
		.map((cell) => cell.text());
const shownCount = (wrapper: Awaited<ReturnType<typeof mountList>>): number => Number(/^(\d+) von/.exec(wrapper.find('.count').text())![1]);
const ids = (wrapper: Awaited<ReturnType<typeof mountList>>): string[] => wrapper.findAll('.id').map((cell) => cell.text());

describe('Questions', () => {
	it('lists the first 20 general questions and the 10 of the state, with id and text, none expanded', async () => {
		const wrapper = await mountList();
		expect(wrapper.find('.load-failed').exists()).toBe(false);
		expect(wrapper.find('.state-select span').text()).toBe('Fragen anzeigen für');
		const all = ids(wrapper);
		expect(wrapper.findAll('table')).toHaveLength(2);
		expect(general(wrapper)).toHaveLength(20);
		expect(all).toHaveLength(30);
		expect(all[19]).toBe('20');
		expect(all.at(-1)).toBe('NW-10');
		expect(wrapper.find('.count').text()).toBe('310 von 310 Fragen · Seite 1 von 15');
		expect(wrapper.find('.detail').exists()).toBe(false);
		expect(wrapper.find('.text').text()).toContain('offen etwas gegen die Regierung sagen');
	});

	it('opens a question to show its answers and a way to answer it, one at a time', async () => {
		const wrapper = await mountList();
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
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('Welches Wappen');
		const item = wrapper.findAll('.item').find((row) => row.find('.id').text() === 'NW-1');
		if (!item) throw new Error('NW-1 not listed');
		await item.find('.text').trigger('click');
		expect(wrapper.findAll('.detail .answers.pictures img')).toHaveLength(4);
		expect(wrapper.findAll('.detail > td > .question-image')).toHaveLength(0);
	});

	it('finds a question by its text or by one of its answers, ignoring case and umlauts', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('MEINUNGSFREIHEIT');
		expect(ids(wrapper)).toContain('1');
		expect(shownCount(wrapper)).toBeLessThan(310);
		await wrapper.find('.search').setValue('regierung sagen');
		expect(ids(wrapper)).toContain('1');
		await wrapper.find('.search').setValue('buerger');
		const typedWithUe = ids(wrapper);
		const count = shownCount(wrapper);
		expect(count).toBeGreaterThan(1);
		await wrapper.find('.search').setValue('Bürger');
		expect(ids(wrapper)).toEqual(typedWithUe);
		expect(shownCount(wrapper)).toBe(count);
	});

	it('finds a question by its number, and a decomposed umlaut like a normal one', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('NW-8');
		expect(ids(wrapper)).toEqual(['NW-8']);
		await wrapper.find('.search').setValue('130');
		expect(ids(wrapper)).toContain('130');
		await wrapper.find('.search').setValue('Bu\u0308rger');
		const composed = ids(wrapper);
		const count = shownCount(wrapper);
		await wrapper.find('.search').setValue('Bürger');
		expect(count).toBeGreaterThan(1);
		expect(ids(wrapper)).toEqual(composed);
		expect(shownCount(wrapper)).toBe(count);
	});

	it.each([
		['strasse', '14'],
		['Straße', '14'],
		['laender', '64'],
		['Länder', '64'],
		['oeffentlich', '19'],
		['Öffentlich', '19']
	])('finds %s by the spelling with ss, ae or oe as well as with ß, ä or ö', async (term, id) => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue(term);
		expect(ids(wrapper)).toContain(id);
	});

	it('announces the result count', async () => {
		expect((await mountList()).find('.count').attributes('role')).toBe('status');
	});

	it('lists the questions of the chosen state, not of the default one', async () => {
		const all = ids(await mountList('BY'));
		expect(all).toHaveLength(30);
		expect(all.at(-1)).toBe('BY-10');
		expect(all.some((id) => id.startsWith('NW-'))).toBe(false);
	});

	it('shows the questions of another state without changing her own state', async () => {
		const wrapper = await mountList('BY');
		await wrapper.find('.state-select select').setValue('HH');
		expect(ids(wrapper)).toHaveLength(30);
		expect(ids(wrapper).at(-1)).toBe('HH-10');
		expect(wrapper.find('.count').text()).toBe('310 von 310 Fragen · Seite 1 von 15');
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
		const wrapper = await mountWith(pinia);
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
		const wrapper = await mountWith(signedIn());
		await flushPromises();
		expect(wrapper.find('.status').text()).toBe('Gemeistert');
		expect(wrapper.find('.status').classes()).toContain('mastered');
	});

	it('still lists the questions when her progress cannot be loaded', async () => {
		localStorage.clear();
		stubApi({'GET /api/answers': fail(500)});
		const wrapper = await mountWith(signedIn());
		await flushPromises();
		expect(ids(wrapper)).toHaveLength(30);
		expect(wrapper.find('.unseen').exists()).toBe(true);
		expect(wrapper.find('.load-failed').attributes('role')).toBe('alert');
		expect(wrapper.find('.load-failed').text()).toBe('Dein Fortschritt konnte nicht geladen werden.');
	});

	it('marks the search words in the number and the question text, however they are spelled', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('buerger wahl');
		const row = wrapper.findAll('.item').find((entry) => entry.find('.id').text() === '126')!;
		expect(row.findAll('.text mark').map((mark) => mark.text())).toEqual(['wahl', 'Bürger', 'Bürger', 'Wahl']);
		expect(wrapper.find('.item .id mark').exists()).toBe(false);
		await wrapper.find('.search').setValue('');
		expect(wrapper.find('mark').exists()).toBe(false);
		expect(wrapper.find('.hidden-hit').exists()).toBe(false);
	});

	it('marks the number in its own column and gives no note', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('NW-8');
		expect(wrapper.find('.item .id mark').text()).toBe('NW-8');
		expect(wrapper.find('.hidden-hit').exists()).toBe(false);
	});

	it('says so when a word is only in the answers, and marks it there once the question is open', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('Religionsfreiheit');
		const first = wrapper.findAll('.item')[0];
		expect(first.find('.id').text()).toBe('1');
		expect(first.find('.hidden-hit').text()).toBe('Treffer in Antworten');
		expect(first.find('.text mark').exists()).toBe(false);
		await first.find('.text').trigger('click');
		expect(wrapper.findAll('.detail .answers mark').map((mark) => mark.text())).toEqual(['Religionsfreiheit']);
	});

	it('gives no note when every word is in the question, even if an answer has it too', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('regierung');
		const first = wrapper.findAll('.item')[0];
		expect(first.find('.id').text()).toBe('1');
		expect(first.find('.text mark').text()).toBe('Regierung');
		expect(first.find('.hidden-hit').exists()).toBe(false);
	});

	it('gives the note when one word is in the question and another only in the answers', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('regierung religionsfreiheit');
		const first = wrapper.findAll('.item')[0];
		expect(first.find('.text mark').text()).toBe('Regierung');
		expect(first.find('.hidden-hit').exists()).toBe(true);
	});

	it('shows a search like <b> as plain text and makes no markup of it', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('<b>');
		expect(wrapper.find('.none').exists()).toBe(true);
		expect(wrapper.find('table b').exists()).toBe(false);
	});

	it('keeps the search, the state and the open question in the address, without new history entries', async () => {
		const wrapper = await mountList('BY');
		expect(wrapper.router.currentRoute.value.query).toEqual({});
		const position = wrapper.router.options.history.state.position;
		await wrapper.find('.search').setValue('Wappen');
		await flushPromises();
		expect(wrapper.router.currentRoute.value.query).toEqual({q: 'Wappen'});
		await wrapper.find('.state-select select').setValue('HH');
		await flushPromises();
		expect(wrapper.router.currentRoute.value.query).toEqual({q: 'Wappen', s: 'HH'});
		await wrapper.find('.item .text').trigger('click');
		await flushPromises();
		const id = wrapper.find('.item .id').text();
		expect(wrapper.router.currentRoute.value.query).toEqual({q: 'Wappen', s: 'HH', o: id});
		await wrapper.find('.search').setValue('');
		await flushPromises();
		expect(wrapper.router.currentRoute.value.query).toEqual({s: 'HH', o: id, p: '2'});
		await wrapper.find('.state-select select').setValue('BY');
		await flushPromises();
		expect(wrapper.router.currentRoute.value.query).toEqual({o: id, p: '2'});
		expect(wrapper.router.options.history.state.position).toBe(position);
	});

	it('comes back to the same list from the address: search, state and the open question', async () => {
		const wrapper = await mountList('BY', '/p/fragen?q=Wappen&s=HH&o=HH-1');
		expect((wrapper.find('.search').element as HTMLInputElement).value).toBe('Wappen');
		expect((wrapper.find('.state-select select').element as HTMLSelectElement).value).toBe('HH');
		expect(ids(wrapper)).toContain('HH-1');
		expect(ids(wrapper).every((id) => !id.startsWith('NW-') && !id.startsWith('BY-'))).toBe(true);
		expect(wrapper.find('.detail').attributes('id')).toBe('detail-HH-1');
		expect(wrapper.find('mark').exists()).toBe(true);
	});

	it('ignores an address that names no state, no question of the list, or several searches', async () => {
		const wrapper = await mountList('BY', '/p/fragen?s=XX&o=NW-1&q=a&q=b');
		expect((wrapper.find('.state-select select').element as HTMLSelectElement).value).toBe('BY');
		expect(wrapper.find('.detail').exists()).toBe(false);
		expect((wrapper.find('.search').element as HTMLInputElement).value).toBe('');
	});

	it('closes an open question of the old state when another state is chosen, and keeps an open general one', async () => {
		const wrapper = await mountList('BY');
		await wrapper.findAll('table')[1].find('.item .text').trigger('click');
		await wrapper.find('.state-select select').setValue('HH');
		await flushPromises();
		expect(wrapper.find('.detail').exists()).toBe(false);
		expect(wrapper.router.currentRoute.value.query).toEqual({s: 'HH'});
		await wrapper.find('.item .text').trigger('click');
		await wrapper.find('.state-select select').setValue('BY');
		await flushPromises();
		expect(wrapper.find('.detail').attributes('id')).toBe('detail-1');
	});

	it('needs every word and says so when nothing matches', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('meinungsfreiheit xyzzy');
		expect(wrapper.find('.none').text()).toBe('Keine Frage gefunden.');
		expect(wrapper.find('table').exists()).toBe(false);
		expect(wrapper.find('.count').text()).toBe('0 von 310 Fragen');
		await wrapper.find('.search').setValue('');
		expect(ids(wrapper)).toHaveLength(30);
	});
});

describe('Questions address changes', () => {
	it('follows the address when it changes while the list is open', async () => {
		const wrapper = await mountList('BY', '/p/fragen?q=Wappen&s=HH&o=HH-1');
		await wrapper.router.push('/p/fragen');
		await flushPromises();
		expect((wrapper.find('.search').element as HTMLInputElement).value).toBe('');
		expect((wrapper.find('.state-select select').element as HTMLSelectElement).value).toBe('BY');
		expect(wrapper.find('.detail').exists()).toBe(false);
		await wrapper.router.push('/p/fragen?q=Wappen&o=1');
		await flushPromises();
		expect((wrapper.find('.search').element as HTMLInputElement).value).toBe('Wappen');
	});

	it('leaves the address of the next page alone when the list is left', async () => {
		const wrapper = await mountList('BY', '/p/fragen?q=x');
		wrapper.router.addRoute({path: '/p/login', component: {template: '<div />'}});
		await wrapper.router.push('/p/login?next=/x#top');
		await flushPromises();
		expect(wrapper.router.currentRoute.value.fullPath).toBe('/p/login?next=/x#top');
	});

	it('finds no picture question by the hidden "Bild" labels of its options', async () => {
		const wrapper = await mountList();
		await wrapper.find('.search').setValue('bild');
		expect(ids(wrapper)).not.toContain('21');
	});
});

describe('Questions paging', () => {
	const status = (wrapper: Awaited<ReturnType<typeof mountList>>) => wrapper.find('.pager .page-info').text();

	it('shows 20 questions at a time, with the page and the count of all', async () => {
		const wrapper = await mountList();
		expect(general(wrapper)).toHaveLength(20);
		expect(status(wrapper)).toBe('Seite 1 von 15');
		expect(wrapper.find('.count').text()).toBe('310 von 310 Fragen · Seite 1 von 15');
		expect(wrapper.find('.prev').attributes('disabled')).toBeDefined();
		expect(wrapper.find('.next').attributes('disabled')).toBeUndefined();
	});

	it('moves between pages, closes an open question and keeps the page in the address', async () => {
		const wrapper = await mountList();
		await wrapper.find('.item .text').trigger('click');
		await wrapper.find('.next').trigger('click');
		await flushPromises();
		expect(ids(wrapper)[0]).toBe('21');
		expect(status(wrapper)).toBe('Seite 2 von 15');
		expect(wrapper.find('.detail').exists()).toBe(false);
		expect(wrapper.router.currentRoute.value.query).toEqual({p: '2'});
		await wrapper.find('.prev').trigger('click');
		await flushPromises();
		expect(ids(wrapper)[0]).toBe('1');
		expect(wrapper.router.currentRoute.value.query).toEqual({});
	});

	it('ends on the last page with no way forward', async () => {
		const wrapper = await mountList('BY', '/p/fragen?p=15');
		expect(general(wrapper)).toHaveLength(20);
		expect(wrapper.find('.next').attributes('disabled')).toBeDefined();
	});

	it('goes back to the first page when the search changes', async () => {
		const wrapper = await mountList('BY', '/p/fragen?p=3');
		await wrapper.find('.search').setValue('Wahl');
		await flushPromises();
		expect(ids(wrapper)).not.toHaveLength(0);
		expect(wrapper.router.currentRoute.value.query.p).toBeUndefined();
	});

	it('shows no pager for one page and clamps a page that does not exist', async () => {
		const few = await mountList(undefined, '/p/fragen?q=Wappen');
		expect(few.find('.pager').exists()).toBe(false);
		const far = await mountList(undefined, '/p/fragen?p=99');
		expect(status(far)).toBe('Seite 15 von 15');
		const bad = await mountList(undefined, '/p/fragen?p=abc');
		expect(status(bad)).toBe('Seite 1 von 15');
	});

	it('filters both tables with the one search and puts the state choice between them', async () => {
		const wrapper = await mountList('BY');
		const children = [...wrapper.find('main').element.children].map((element) => element.tagName + '.' + element.className);
		expect(children.indexOf('LABEL.state-select')).toBeGreaterThan(children.indexOf('TABLE.question-list'));
		expect(children.lastIndexOf('TABLE.question-list')).toBeGreaterThan(children.indexOf('LABEL.state-select'));
		await wrapper.find('.search').setValue('BY-3');
		await flushPromises();
		const tables = wrapper.findAll('table');
		expect(tables).toHaveLength(1);
		expect(wrapper.findAll('.none')).toHaveLength(1);
		expect(ids(wrapper)).toEqual(['BY-3']);
		await wrapper.find('.search').setValue('Landtag');
		await flushPromises();
		expect(ids(wrapper).length).toBeGreaterThan(0);
	});

	it('keeps the page of the general questions when another state is chosen', async () => {
		const wrapper = await mountList('BY', '/p/fragen?p=3');
		await wrapper.find('.state-select select').setValue('HH');
		await flushPromises();
		expect(general(wrapper)[0]).toBe('41');
		expect(wrapper.router.currentRoute.value.query).toEqual({s: 'HH', p: '3'});
	});

	it('opens the page of a general question named in the address without a page', async () => {
		const wrapper = await mountList('BY', '/p/fragen?o=45');
		expect(general(wrapper)[0]).toBe('41');
		expect(wrapper.find('.detail').attributes('id')).toBe('detail-45');
		await wrapper.router.push('/p/fragen?o=2');
		await flushPromises();
		expect(general(wrapper)[0]).toBe('1');
		expect(wrapper.find('.detail').attributes('id')).toBe('detail-2');
	});

	it('gives each table a heading of its own, the state table named after the state', async () => {
		const wrapper = await mountList('BY');
		expect(wrapper.findAll('h2.part').map((heading) => heading.text())).toEqual(['Allgemeine Fragen', 'Bayern']);
		await wrapper.find('.state-select select').setValue('HH');
		expect(wrapper.findAll('h2.part')[1].text()).toBe('Hamburg');
	});

	it('keeps an open question visible while typing, or closes it when it no longer matches', async () => {
		const wrapper = await mountList('BY', '/p/fragen?p=3&o=45');
		expect(wrapper.find('.detail').attributes('id')).toBe('detail-45');
		await wrapper.find('.search').setValue('');
		await flushPromises();
		expect(general(wrapper)[0]).toBe('41');
		expect(wrapper.find('.detail').exists()).toBe(true);
		await wrapper.find('.search').setValue('xyzzy');
		await flushPromises();
		expect(wrapper.find('.detail').exists()).toBe(false);
		expect(wrapper.router.currentRoute.value.query).toEqual({q: 'xyzzy'});
	});

	it('keeps an open state question when the page changes', async () => {
		const wrapper = await mountList('BY');
		await wrapper.findAll('table')[1].find('.item .text').trigger('click');
		await wrapper.find('.next').trigger('click');
		await flushPromises();
		expect(wrapper.find('.detail').attributes('id')).toBe('detail-BY-1');
	});

	it('moves the focus to the heading of the general questions when the page changes', async () => {
		const focus = vi.spyOn(HTMLElement.prototype, 'focus');
		const wrapper = await mountList();
		await wrapper.find('.next').trigger('click');
		await flushPromises();
		expect(focus.mock.contexts.at(-1)).toBe(wrapper.find('h2.part').element);
		focus.mockRestore();
	});

	it('takes the page from the address when it changes, and does not move an explicit page to the open question', async () => {
		const wrapper = await mountList('BY');
		await wrapper.router.push('/p/fragen?p=4');
		await flushPromises();
		expect(general(wrapper)[0]).toBe('61');
		await wrapper.router.push('/p/fragen?o=45');
		await flushPromises();
		expect(general(wrapper)[0]).toBe('41');
		await wrapper.router.push('/p/fragen?p=1&o=45');
		await flushPromises();
		expect(general(wrapper)[0]).toBe('1');
		expect(wrapper.find('.detail').exists()).toBe(false);
	});
});
