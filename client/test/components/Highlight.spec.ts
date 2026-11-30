import {mount} from '@vue/test-utils';

import Highlight from '@/components/Highlight.vue';

const show = (text: string, words: string[]) =>
	mount({components: {Highlight}, props: {text: String, words: Array}, template: '<p><Highlight :text="text" :words="words" /></p>'}, {props: {text, words}});

describe('Highlight', () => {
	it('marks the words and leaves the rest as plain text', () => {
		const wrapper = show('Alle Bürger wählen', ['buerger']);
		expect(wrapper.findAll('mark').map((mark) => mark.text())).toEqual(['Bürger']);
		expect(wrapper.text()).toBe('Alle Bürger wählen');
	});

	it('shows the text without marks when nothing is searched', () => {
		const wrapper = show('Alle Bürger', []);
		expect(wrapper.find('mark').exists()).toBe(false);
		expect(wrapper.text()).toBe('Alle Bürger');
	});

	it('never turns the text or the words into markup', () => {
		const wrapper = show('a <b>x</b> c', ['<b>']);
		expect(wrapper.find('b').exists()).toBe(false);
		expect(wrapper.find('mark').text()).toBe('<b>');
		expect(wrapper.text()).toBe('a <b>x</b> c');
	});
});
