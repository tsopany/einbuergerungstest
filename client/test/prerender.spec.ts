import {build, fileOf, render, robots, sitemap} from '@/prerender';
import {publicPaths, questionPath} from '@/lib/paths';
import {questionById} from '@/lib/questions';
import {ORIGIN} from '@/lib/seo';

const template = '<html><head><title>Einbürgerungstest</title></head><body><div id="app"></div></body></html>';

describe('prerender', () => {
	it('writes every address to a file of its own, the start page to index.html', () => {
		expect(fileOf('/')).toBe('index.html');
		expect(fileOf('/impressum')).toBe('impressum/index.html');
		expect(fileOf('/fragen/seite/2')).toBe('fragen/seite/2/index.html');
	});

	it('renders the landing page to HTML with its head', async () => {
		const {html, head, found} = await render('/');
		expect(found).toBe(true);
		expect(html).toContain('<h1>Einbürgerungstest online üben</h1>');
		expect(html).toContain('href="/bundesland/nordrhein-westfalen"');
		expect(head.canonical).toBe(`${ORIGIN}/`);
	});

	it('renders a question with the right option marked, without any script', async () => {
		const {html, head} = await render(questionPath(questionById.get('1')!));
		expect(html).toContain('In Deutschland dürfen Menschen offen etwas gegen die Regierung sagen');
		expect(html).toContain('<li class="option right"><!--v-if--> hier Meinungsfreiheit gilt.</li>');
		expect(head.description).toMatch(/^Richtige Antwort: hier Meinungsfreiheit gilt\./);
	});

	it('renders a list page, a state page and the Impressum', async () => {
		expect((await render('/fragen/seite/2')).html).toContain('Seite 2 von 15');
		expect((await render('/bundesland/bayern')).html).toContain('Einbürgerungstest Bayern');
		expect((await render('/impressum')).html).toContain('Tsopany DOO');
	});

	it('says an unknown address is not found', async () => {
		const result = await render('/seite-nicht-gefunden');
		expect(result.found).toBe(false);
		expect(result.html).toContain('Nicht gefunden');
		expect(result.head.robots).toBe('noindex');
	});

	it('puts the markup and the head into the template, and adds the 404 page, the robots file and the sitemap', async () => {
		const files = await build(template, ['/', '/impressum']);
		expect(Object.keys(files).sort((a, b) => a.localeCompare(b))).toEqual(['404.html', 'impressum/index.html', 'index.html', 'robots.txt', 'sitemap.xml']);
		expect(files['index.html']).toContain('<div id="app"><!--[--><div class="page">');
		expect(files['index.html']).toContain('<title data-seo>Einbürgerungstest online üben | Kostenlos</title>');
		expect(files['index.html']).toContain('<link data-seo rel="canonical" href="https://einbuergerung.schule/" />');
		expect(files['index.html']).not.toContain('<title>Einbürgerungstest</title>');
		expect(files['404.html']).toContain('content="noindex"');
		expect(files['404.html']).not.toContain('rel="canonical"');
	});

	it('refuses a template that has no title or no app element', async () => {
		await expect(build('<div id="app"></div>', ['/'])).rejects.toThrow('template');
		await expect(build('<title>Einbürgerungstest</title>', ['/'])).rejects.toThrow('template');
	});

	it('stops the build when a public address does not render a public page', async () => {
		await expect(build(template, ['/fragen/unbekannt'])).rejects.toThrow('/fragen/unbekannt did not render a public page');
	});

	it('keeps crawlers out of the app and the api and names the sitemap', () => {
		expect(robots()).toBe(`User-agent: *\nDisallow: /p/\nDisallow: /api/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
	});

	it('lists every public address in the sitemap with the date of the catalogue', () => {
		const xml = sitemap(publicPaths());
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true);
		expect(xml.match(/<url>/g)).toHaveLength(493);
		expect(xml).toContain(`<url><loc>${ORIGIN}/</loc><lastmod>2025-05-07</lastmod></url>`);
		expect(xml).toContain(`<loc>${ORIGIN}/fragen/seite/2</loc>`);
		expect(xml).not.toContain('/p/');
	});
});
