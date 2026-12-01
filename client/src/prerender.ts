import {createPinia} from 'pinia';
import {createSSRApp} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {createMemoryHistory, createRouter} from 'vue-router';

import App from './App.vue';
import i18n from './lib/i18n';
import {publicPaths} from './lib/paths';
import {CATALOGUE_DATE, headFor, ORIGIN, renderHead, type Head} from './lib/seo';
import {routes} from './router';

export type Files = Record<string, string>;

const TITLE = '<title>Einbürgerungstest</title>';
const ROOT = '<div id="app"></div>';

export const fileOf = (route: string): string => (route === '/' ? 'index.html' : `${route.slice(1)}/index.html`);

export async function render(path: string): Promise<{html: string; head: Head; found: boolean}> {
	const router = createRouter({history: createMemoryHistory(), routes});
	await router.push(path);
	await router.isReady();
	const route = router.currentRoute.value;
	const html = await renderToString(createSSRApp(App).use(createPinia()).use(router).use(i18n));
	return {html, head: headFor(route), found: route.name !== 'not-found'};
}

export const robots = (): string => `User-agent: *\nDisallow: /p/\nDisallow: /api/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

const entry = (path: string): string => '<url><loc>' + ORIGIN + path + '</loc><lastmod>' + CATALOGUE_DATE + '</lastmod></url>';

export const sitemap = (paths: string[]): string =>
	`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(entry).join('\n')}\n</urlset>\n`;

function fill(template: string, html: string, head: Head): string {
	if (!template.includes(TITLE) || !template.includes(ROOT)) throw new Error('template needs the title and the app element');
	return template.replace(TITLE, () => renderHead(head)).replace(ROOT, () => `<div id="app">${html}</div>`);
}

export async function build(template: string, paths = publicPaths()): Promise<Files> {
	const files: Files = {};
	for (const path of paths) {
		const {html, head, found} = await render(path);
		if (!found || !head.canonical) throw new Error(`${path} did not render a public page`);
		files[fileOf(path)] = fill(template, html, head);
	}
	const missing = await render('/seite-nicht-gefunden');
	files['404.html'] = fill(template, missing.html, missing.head);
	files['robots.txt'] = robots();
	files['sitemap.xml'] = sitemap(paths);
	return files;
}
