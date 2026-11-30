export interface Folded {
	source: string;
	text: string;
	starts: number[];
}

export interface Piece {
	text: string;
	mark: boolean;
}

const MARKS = /\p{M}/gu;
const REPLACEMENTS: Record<string, string> = {ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss'};

const foldChar = (char: string): string => {
	const lower = char.toLowerCase();
	return (REPLACEMENTS[lower] ?? lower).normalize('NFD').replace(MARKS, '');
};

const cache = new Map<string, Folded>();

export function fold(input: string): Folded {
	const cached = cache.get(input);
	if (cached) return cached;
	const source = input.normalize('NFC');
	const starts: number[] = [];
	let text = '';
	for (const char of source) {
		for (let unit = 0; unit < char.length; unit += 1) starts.push(text.length);
		text += foldChar(char);
	}
	starts.push(text.length);
	const folded = {source, text, starts};
	cache.set(input, folded);
	return folded;
}

const MAX_QUERY = 200;
const MAX_WORDS = 10;

export const queryWords = (query: string): string[] => [...new Set(fold(query.slice(0, MAX_QUERY)).text.split(/\s+/).filter(Boolean))].slice(0, MAX_WORDS);

function* occurrences(text: string, word: string): Generator<number> {
	for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) yield at;
}

function markedUnits({source, text, starts}: Folded, words: readonly string[]): boolean[] {
	const marked = new Array<boolean>(source.length).fill(false);
	const cover = (from: number, to: number): void => {
		marked.forEach((_, unit) => {
			if (starts[unit] < to && starts[unit + 1] > from) marked[unit] = true;
		});
	};
	for (const word of words.filter(Boolean)) for (const at of occurrences(text, word)) cover(at, at + word.length);
	return marked;
}

export function highlight(input: string, words: readonly string[]): Piece[] {
	const folded = fold(input);
	const marked = markedUnits(folded, words);
	const pieces: Piece[] = [];
	let unit = 0;
	for (const char of folded.source) {
		const mark = marked[unit];
		const last = pieces.at(-1);
		if (last?.mark === mark) last.text += char;
		else pieces.push({text: char, mark});
		unit += char.length;
	}
	return pieces;
}

export const matches = (input: string, word: string): boolean => fold(input).text.includes(word);

export function hiddenHit(id: string, text: string, options: readonly string[], words: readonly string[]): boolean {
	return words.some((word) => !matches(id, word) && !matches(text, word) && options.some((option) => matches(option, word)));
}
