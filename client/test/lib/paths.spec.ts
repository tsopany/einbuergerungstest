import {LIST_PAGES, listPath, publicPaths, questionPath, statePath} from '@/lib/paths';
import {PAGE_SIZE, questionById} from '@/lib/questions';

describe('paths', () => {
	it('builds the addresses of the public pages', () => {
		expect(questionPath(questionById.get('21')!)).toBe('/fragen/21-welches-ist-das-wappen-der-bundesrepublik-deutschland');
		expect(statePath('Nordrhein-Westfalen')).toBe('/bundesland/nordrhein-westfalen');
		expect(listPath(1)).toBe('/fragen');
		expect(listPath(2)).toBe('/fragen/seite/2');
	});

	it('pages the 300 general questions', () => {
		expect(PAGE_SIZE).toBe(20);
		expect(LIST_PAGES).toBe(15);
	});

	it('lists every public page once: start, Impressum, 15 list pages, 16 states and 460 questions', () => {
		const paths = publicPaths();
		expect(paths).toHaveLength(2 + LIST_PAGES + 16 + 460);
		expect(new Set(paths).size).toBe(paths.length);
		expect(paths.slice(0, 3)).toEqual(['/', '/impressum', '/fragen']);
		expect(paths).toContain('/fragen/seite/15');
		expect(paths).toContain('/bundesland/baden-wuerttemberg');
		expect(paths.some((path) => path.startsWith('/p/'))).toBe(false);
	});
});
