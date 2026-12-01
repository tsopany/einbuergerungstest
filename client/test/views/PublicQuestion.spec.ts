import {mount, RouterLinkStub} from '@vue/test-utils';
import {createPinia} from 'pinia';

import i18n from '@/lib/i18n';
import {questionPath, statePath} from '@/lib/paths';
import {imageSize, questionById} from '@/lib/questions';
import {questionSlug} from '@/lib/slug';
import PublicQuestion from '@/views/PublicQuestion.vue';

const slugOf = (id: string) => questionSlug(questionById.get(id)!);
const mountPage = (id: string) => mount(PublicQuestion, {props: {slug: slugOf(id)}, global: {plugins: [createPinia(), i18n], stubs: {RouterLink: RouterLinkStub}}});
const target = (wrapper: ReturnType<typeof mountPage>, selector: string) => wrapper.findComponent<typeof RouterLinkStub>(selector).props('to');

describe('PublicQuestion', () => {
	it('shows the question, the four options and marks the right one', () => {
		const wrapper = mountPage('1');
		expect(wrapper.find('h1').text()).toBe(questionById.get('1')!.text);
		expect(wrapper.find('.header').text()).toBe('Frage 1');
		const options = wrapper.findAll('.option');
		expect(options.map((option) => option.text())).toEqual(questionById.get('1')!.options);
		expect(options.map((option) => option.classes('right'))).toEqual([false, false, false, true]);
		expect(wrapper.find('.answer').text()).toBe('Richtige Antwort: hier Meinungsfreiheit gilt.');
	});

	it('offers to practise the question and goes to the neighbours, but not past the first and last', () => {
		const wrapper = mountPage('7');
		expect(target(wrapper, '.practice')).toBe('/p/frage/7');
		expect(target(wrapper, '.prev')).toBe(questionPath(questionById.get('6')!));
		expect(target(wrapper, '.next')).toBe(questionPath(questionById.get('8')!));
		expect(mountPage('1').find('.prev').exists()).toBe(false);
		expect(mountPage('300').find('.next').exists()).toBe(false);
		expect(mountPage('NW-10').find('.next').exists()).toBe(false);
		expect(target(mountPage('NW-2'), '.prev')).toBe(questionPath(questionById.get('NW-1')!));
	});

	it('links the breadcrumb to the question list, or to the state for a state question', () => {
		expect(
			mountPage('7')
				.findAllComponents<typeof RouterLinkStub>('.crumbs a')
				.map((link) => link.props('to'))
		).toEqual(['/', '/fragen']);
		expect(
			mountPage('NW-1')
				.findAllComponents<typeof RouterLinkStub>('.crumbs a')
				.map((link) => link.props('to'))
		).toEqual(['/', statePath('Nordrhein-Westfalen')]);
	});

	it('shows four pictures with their size and the credit, and no alt text that would repeat the label', () => {
		const wrapper = mountPage('21');
		const pictures = wrapper.findAll('.option img');
		expect(pictures).toHaveLength(4);
		expect(pictures[0].attributes()).toMatchObject({
			src: '/images/21-1.png',
			alt: '',
			width: String(imageSize('21-1.png').width),
			height: String(imageSize('21-1.png').height)
		});
		expect(wrapper.find('.options').classes()).toContain('pictures');
		expect(wrapper.find('.answer').text()).toBe('Richtige Antwort: Bild 1');
	});

	it('shows a single picture above the question with its size and credit', () => {
		const wrapper = mountPage('55');
		const picture = wrapper.find('.question-image');
		expect(picture.attributes()).toMatchObject({src: '/images/55-1.png', width: '1000', height: '714'});
		expect(picture.attributes('alt')).toBe('Abbildung zu Frage 55');
		expect(wrapper.find('.credit').text()).toContain('Deutscher Bundestag');
		expect(wrapper.find('.option img').exists()).toBe(false);
	});

	it('loads the pictures lazily, except the first one above the question', () => {
		expect(
			mountPage('21')
				.findAll('.option img')
				.every((image) => image.attributes('loading') === 'lazy')
		).toBe(true);
		expect(mountPage('55').find('.question-image').attributes('loading')).toBeUndefined();
	});
});
