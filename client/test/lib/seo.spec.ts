import {afterNavigation, applyHead, headFor, ORIGIN, renderHead} from '@/lib/seo';
import {publicPaths} from '@/lib/paths';
import router from '@/router';
import {questionPath} from '@/lib/paths';
import {questionById} from '@/lib/questions';
import {questionSlug} from '@/lib/slug';

const at = (name: string, path: string, params: Record<string, string> = {}) => headFor({name, path, params});
const slugOf = (id: string) => questionSlug(questionById.get(id)!);
const question = (id: string) => at('public-question', questionPath(questionById.get(id)!), {slug: slugOf(id)});

describe('headFor', () => {
	it('gives the start page a title, a description and the canonical address', () => {
		const head = at('home', '/');
		expect(head.title).toBe('Einbürgerungstest online üben | Kostenlos');
		expect(head.description).toContain('460 Fragen');
		expect(head.canonical).toBe(`${ORIGIN}/`);
		expect(head.robots).toBeUndefined();
	});

	it('puts the number, the question and the right answer on a question page, within the length limits', () => {
		const head = question('1');
		expect(head.title).toBe('Frage 1: In Deutschland dürfen Menschen… | Einbürgerungstest');
		expect(head.description).toMatch(/^Richtige Antwort: hier Meinungsfreiheit gilt\. In Deutschland dürfen Menschen/);
		expect(head.canonical).toBe(`${ORIGIN}${questionPath(questionById.get('1')!)}`);
		for (const id of ['1', '21', '130', 'NW-1']) {
			expect(question(id).title.length).toBeLessThanOrEqual(60);
			expect(question(id).description?.length).toBeDefined();
			expect(question(id).description!.length).toBeLessThanOrEqual(155);
		}
	});

	it('does not give the answer of a picture question as "Bild 3", in the description or in the structured data', () => {
		const head = question('21');
		expect(head.description).toBe('Welches ist das Wappen der Bundesrepublik Deutschland? Mit vier Bildern zur Auswahl und der richtigen Antwort.');
		expect(head.ld.map((item) => item['@type'])).toEqual(['WebSite', 'Organization', 'BreadcrumbList']);
		expect(question('1').ld.map((item) => item['@type'])).toContain('Question');
	});

	it('names the state on a state page and links the breadcrumb to it', () => {
		const head = at('public-state', '/bundesland/nordrhein-westfalen', {slug: 'nordrhein-westfalen'});
		expect(head.title).toBe('Einbürgerungstest Nordrhein-Westfalen: Landesfragen');
		expect(head.description).toBe('Die 10 Landesfragen zum Einbürgerungstest für Nordrhein-Westfalen mit den richtigen Antworten.');
		expect(at('public-state', '/bundesland/saarland', {slug: 'saarland'}).description).toContain('für das Saarland');
		expect(head.canonical).toBe(`${ORIGIN}/bundesland/nordrhein-westfalen`);
		const crumbs = head.ld.find((item) => item['@type'] === 'BreadcrumbList') as {itemListElement: {name: string; item: string}[]};
		expect(crumbs.itemListElement.map((entry) => entry.name)).toEqual(['Start', 'Nordrhein-Westfalen']);
	});

	it('uses the same names in the breadcrumb as on the page', () => {
		const names = (head: ReturnType<typeof headFor>) =>
			(head.ld.find((item) => item['@type'] === 'BreadcrumbList') as {itemListElement: {name: string}[]}).itemListElement.map((entry) => entry.name);
		expect(names(question('7'))).toEqual(['Start', 'Alle Fragen', 'Frage 7']);
		expect(names(at('catalogue', '/fragen'))).toEqual(['Start', 'Alle Fragen']);
		expect(names(question('NW-1'))).toEqual(['Start', 'Nordrhein-Westfalen', 'Frage NW-1']);
	});

	it('keeps the title within 60 characters and the description within 155 on every public page', () => {
		for (const path of publicPaths()) {
			const {name, params} = router.resolve(path);
			const head = at(String(name), path, params as Record<string, string>);
			expect(head.title.length, path).toBeLessThanOrEqual(60);
			expect(head.description?.length ?? 0, path).toBeLessThanOrEqual(155);
			expect(head.canonical, path).toBe(`${ORIGIN}${path}`);
		}
	});

	it('keeps the first list page at /fragen and numbers the others', () => {
		expect(at('catalogue', '/fragen').title).toBe('Alle 300 Fragen zum Einbürgerungstest');
		const second = at('catalogue-page', '/fragen/seite/2', {page: '2'});
		expect(second.title).toBe('Alle 300 Fragen zum Einbürgerungstest – Seite 2');
		expect(second.canonical).toBe(`${ORIGIN}/fragen/seite/2`);
	});

	it('describes the Impressum', () => {
		expect(at('impressum', '/impressum').title).toBe('Impressum und Datenschutz | Einbürgerungstest');
	});

	it('marks every app page and the not-found page noindex and gives them no canonical address', () => {
		for (const [name, path] of [
			['question', '/p/frage/1'],
			['login', '/p/login'],
			['not-found', '/nope']
		]) {
			const head = at(name, path);
			expect(head.robots).toBe('noindex');
			expect(head.canonical).toBeUndefined();
		}
		expect(at('not-found', '/nope').title).toBe('Seite nicht gefunden | Einbürgerungstest');
		expect(at('login', '/p/login').title).toBe('Anmelden | Einbürgerungstest');
		expect(at('exam', '/p/pruefung').title).toBe('Einbürgerungstest');
	});

	it('adds the website, the organisation and, on a question, the breadcrumb and the question with its accepted answer', () => {
		const types = (head: ReturnType<typeof headFor>) => head.ld.map((item) => item['@type']);
		expect(types(at('home', '/'))).toEqual(['WebSite', 'Organization']);
		expect(types(question('1'))).toEqual(['WebSite', 'Organization', 'BreadcrumbList', 'Question']);
		const ld = question('1').ld.find((item) => item['@type'] === 'Question') as {name: string; acceptedAnswer: {text: string}};
		expect(ld.acceptedAnswer.text).toBe('hier Meinungsfreiheit gilt.');
		expect(types(at('not-found', '/nope'))).toEqual([]);
	});
});

describe('renderHead', () => {
	it('renders the title, the description, the canonical link, the share tags and the structured data', () => {
		const html = renderHead(question('1'));
		expect(html).toContain('<title data-seo>Frage 1: In Deutschland dürfen Menschen… | Einbürgerungstest</title>');
		expect(html).toContain('<meta data-seo name="description" content="Richtige Antwort: hier Meinungsfreiheit gilt.');
		expect(html).toContain(`<link data-seo rel="canonical" href="${ORIGIN}/fragen/`);
		expect(html).toContain('<meta data-seo property="og:locale" content="de_DE" />');
		expect(html).toContain(`<meta data-seo property="og:image" content="${ORIGIN}/og.png" />`);
		expect(html).toContain('<meta data-seo name="twitter:card" content="summary_large_image" />');
		expect(html).toContain('<script data-seo type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite"');
		expect(html).not.toContain('noindex');
	});

	it('renders only the title and the robots tag for a page that is not indexed', () => {
		const html = renderHead(at('question', '/p/frage/1'));
		expect(html).toBe('<title data-seo>Einbürgerungstest</title><meta data-seo name="robots" content="noindex" />');
	});

	it('escapes quotes, ampersands and angle brackets in the text and in the data', () => {
		const html = renderHead({title: 'A & "B" <c>', description: 'x"y', canonical: `${ORIGIN}/`, ld: [{'@type': 'X', name: '</script>'}]});
		expect(html).toContain('<title data-seo>A &amp; &quot;B&quot; &lt;c&gt;</title>');
		expect(html).toContain('content="x&quot;y"');
		expect(html).toContain('\\u003c/script>');
		expect(html).not.toContain('</script></script>');
	});
});

describe('afterNavigation', () => {
	it('writes the head of the page that was reached, but not of a navigation that failed', () => {
		document.head.innerHTML = '<title>Alt</title>';
		afterNavigation({name: 'impressum', path: '/impressum', params: {}}, undefined, new Error('cancelled'));
		expect(document.title).toBe('Alt');
		afterNavigation({name: 'impressum', path: '/impressum', params: {}});
		expect(document.title).toBe('Impressum und Datenschutz | Einbürgerungstest');
	});
});

describe('applyHead', () => {
	it('replaces the page title and every earlier managed tag, and leaves the other tags alone', () => {
		document.head.innerHTML = '<title>Alt</title><meta name="viewport" content="x"><meta data-seo name="description" content="alt">';
		applyHead(document, at('impressum', '/impressum'));
		applyHead(document, at('home', '/'));
		expect(document.title).toBe('Einbürgerungstest online üben | Kostenlos');
		expect(document.head.querySelectorAll('title')).toHaveLength(1);
		expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
		expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
		expect(document.head.querySelector('meta[name="viewport"]')).not.toBeNull();
	});
});
