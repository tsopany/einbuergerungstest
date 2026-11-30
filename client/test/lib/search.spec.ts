import {fold, hiddenHit, highlight, matches, queryWords} from '@/lib/search';

const marked = (text: string, query: string): string[] =>
	highlight(text, queryWords(query))
		.filter((piece) => piece.mark)
		.map((piece) => piece.text);

describe('search', () => {
	it('folds case, accents and the German spellings, and remembers where every character starts', () => {
		expect(fold('Bürger').text).toBe('buerger');
		expect(fold('Straße').text).toBe('strasse');
		expect(fold('École').text).toBe('ecole');
		expect(fold('Bürger').starts).toEqual([0, 1, 3, 4, 5, 6, 7]);
	});

	it('maps a decomposed umlaut like a composed one', () => {
		const decomposed = 'Bürger';
		expect(fold(decomposed).text).toBe('buerger');
		expect(fold(decomposed).source).toBe('Bürger');
		expect(marked(decomposed, 'buerger')).toEqual(['Bürger']);
	});

	it('splits a query into folded words', () => {
		expect(queryWords('  Bürger   WAHL ')).toEqual(['buerger', 'wahl']);
		expect(queryWords('')).toEqual([]);
		expect(queryWords('.* (')).toEqual(['.*', '(']);
		expect(queryWords('wahl wahl WAHL')).toEqual(['wahl']);
		expect(queryWords(Array.from({length: 50}, (_, n) => `w${n}`).join(' '))).toHaveLength(10);
		expect(queryWords('a '.repeat(1000))).toEqual(['a']);
	});

	it.each(['buerger', 'Bürger', 'bürger', 'BUERGER'])('marks the whole word "Bürger" for the query %s', (query) => {
		expect(highlight('Alle Bürger wählen', queryWords(query))).toEqual([
			{text: 'Alle ', mark: false},
			{text: 'Bürger', mark: true},
			{text: ' wählen', mark: false}
		]);
	});

	it('marks the part of a longer word, whatever the word forms', () => {
		expect(marked('Bürgerinnen und Bürger', 'bürger')).toEqual(['Bürger', 'Bürger']);
	});

	it('marks ß for the query ss, and ss in the text for the query ß', () => {
		expect(marked('Die Straße', 'strasse')).toEqual(['Straße']);
		expect(marked('Die Strasse', 'straße')).toEqual(['Strasse']);
	});

	it('marks the umlaut whole when only a part of its spelling is searched', () => {
		expect(marked('Länder', 'laen')).toEqual(['Län']);
	});

	it('joins hits that overlap or touch into one mark', () => {
		expect(marked('Bundesrepublik', 'bundes republik')).toEqual(['Bundesrepublik']);
		expect(marked('Bundesrepublik', 'bundesre desrep')).toEqual(['Bundesrep']);
	});

	it('gives the text unchanged when nothing is searched or found', () => {
		expect(highlight('Alle Bürger', [])).toEqual([{text: 'Alle Bürger', mark: false}]);
		expect(highlight('Alle Bürger', ['xyz'])).toEqual([{text: 'Alle Bürger', mark: false}]);
		expect(highlight('', ['a'])).toEqual([]);
	});

	it.each(['.*', '(', '[a-z]', '<b>', '\\'])('treats %s as plain text', (query) => {
		expect(highlight('Alle Bürger', queryWords(query))).toEqual([{text: 'Alle Bürger', mark: false}]);
		expect(marked('a.*b (x) [a-z] <b> \\', query)).toEqual([query]);
	});

	it('marks a number inside an id', () => {
		expect(marked('NW-8', 'nw-8')).toEqual(['NW-8']);
		expect(marked('130', '30')).toEqual(['30']);
	});

	it('knows whether a text has a word', () => {
		expect(matches('Bürger', 'buerger')).toBe(true);
		expect(matches('Bürger', 'wahl')).toBe(false);
	});

	describe('hidden hits', () => {
		const text = 'Wer darf wählen?';
		const options = ['Nur Bürger', 'Alle', 'Niemand', 'Nur Beamte'];

		it('is a hit when a word is only in the answers', () => {
			expect(hiddenHit('5', text, options, ['buerger'])).toBe(true);
		});

		it('is not a hit when the word is in the question, whatever the answers say', () => {
			expect(hiddenHit('5', text, options, ['waehlen'])).toBe(false);
			expect(hiddenHit('5', 'Alle Bürger', options, ['buerger'])).toBe(false);
		});

		it('is a hit when one word is in the question and another only in the answers', () => {
			expect(hiddenHit('5', text, options, ['waehlen', 'beamte'])).toBe(true);
		});

		it('never counts the number as a hit in the answers', () => {
			expect(hiddenHit('130', text, ['130 Euro', 'a', 'b', 'c'], ['130'])).toBe(false);
		});

		it('is no hit without words or without a match anywhere', () => {
			expect(hiddenHit('5', text, options, [])).toBe(false);
			expect(hiddenHit('5', text, options, ['xyz'])).toBe(false);
		});
	});
});
