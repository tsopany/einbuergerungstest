import {COMPANY, CONTACT_EMAIL} from '@/lib/legal';
import {questionPath, statePath} from '@/lib/paths';
import {forState, isPictureOptions, questions} from '@/lib/questions';
import {questionBySlug, stateBySlug} from '@/lib/slug';
import {GENERAL_COUNT, STATE_COUNT, STATES, stateOf} from '#shared/ids';
import type {Question} from '#shared/question';

export const ORIGIN = 'https://einbuergerung.schule';
export const CATALOGUE_DATE = '2025-05-07';

const SITE = 'Einbürgerungstest';

const NAMED: Record<string, string> = {'not-found': 'Seite nicht gefunden', login: 'Anmelden'};

export type Ld = Record<string, unknown>;

export interface Head {
	title: string;
	description?: string;
	canonical?: string;
	robots?: string;
	ld: Ld[];
}

interface Page {
	title: string;
	description: string;
	trail: [string, string][];
	ld?: Ld[];
}

interface Located {
	name?: unknown;
	path: string;
	params: Record<string, unknown>;
}

const clip = (text: string, max: number): string => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

const stateName = (code: string | null): string => STATES.find((state) => state.code === code)?.name ?? '';

const questionPage = (question: Question): Page => {
	const answer = question.options[question.correct];
	const heading = clip(`Frage ${question.id}: ${question.text}`, 40);
	const pictures = isPictureOptions(question);
	const stop = /[.!?]$/.test(answer) ? '' : '.';
	const summary = pictures ? `${question.text} Mit vier Bildern zur Auswahl und der richtigen Antwort.` : `Richtige Antwort: ${answer}${stop} ${question.text}`;
	const state = stateOf(question.id);
	const trail: [string, string][] = state ? [[stateName(state), statePath(stateName(state))]] : [['Alle Fragen', '/fragen']];
	return {
		title: `${heading} | ${SITE}`,
		description: clip(summary, 155),
		trail: [...trail, [`Frage ${question.id}`, questionPath(question)]],
		ld: pictures ? [] : [{'@type': 'Question', name: question.text, eduQuestionType: 'Multiple choice', acceptedAnswer: {'@type': 'Answer', text: answer}}]
	};
};

function pageOf({name, params}: Located): Page | null {
	if (name === 'home')
		return {
			title: `${SITE} online üben | Kostenlos`,
			description: `Alle ${questions.length} Fragen des Einbürgerungstests kostenlos online üben: ${GENERAL_COUNT} allgemeine Fragen und 10 Fragen je Bundesland, mit Probeprüfung.`,
			trail: []
		};
	if (name === 'catalogue' || name === 'catalogue-page') {
		const page = Number(params.page ?? 1);
		const suffix = page > 1 ? ` – Seite ${page}` : '';
		return {
			title: `Alle ${GENERAL_COUNT} Fragen zum Einbürgerungstest${suffix}`,
			description: `Alle ${GENERAL_COUNT} allgemeinen Fragen des Einbürgerungstests mit den richtigen Antworten.`,
			trail: [['Alle Fragen', '/fragen']]
		};
	}
	if (name === 'public-question') return questionPage(questionBySlug.get(String(params.slug))!);
	if (name === 'public-state') {
		const state = stateName(stateBySlug.get(String(params.slug)) ?? null);
		return {
			title: `${SITE} ${state}: Landesfragen`,
			description: `Die ${STATE_COUNT} Landesfragen zum Einbürgerungstest für ${forState(state)} mit den richtigen Antworten.`,
			trail: [[state, statePath(state)]]
		};
	}
	if (name === 'impressum')
		return {
			title: `Impressum und Datenschutz | ${SITE}`,
			description: `Impressum und Datenschutzerklärung von ${COMPANY.name}, dem Betreiber des Einbürgerungstest-Trainers.`,
			trail: [['Impressum', '/impressum']]
		};
	return null;
}

const site = (): Ld[] => [
	{'@context': 'https://schema.org', '@type': 'WebSite', name: SITE, url: `${ORIGIN}/`},
	{'@context': 'https://schema.org', '@type': 'Organization', name: COMPANY.name, url: `${ORIGIN}/`, email: CONTACT_EMAIL}
];

const breadcrumbs = (trail: [string, string][]): Ld => ({
	'@context': 'https://schema.org',
	'@type': 'BreadcrumbList',
	itemListElement: [['Start', '/'], ...trail].map(([crumb, path], index) => ({'@type': 'ListItem', position: index + 1, name: crumb, item: `${ORIGIN}${path}`}))
});

export function headFor(route: Located): Head {
	const page = pageOf(route);
	if (!page) {
		const named = NAMED[String(route.name)];
		return {title: named ? `${named} | ${SITE}` : SITE, robots: 'noindex', ld: []};
	}
	const trail = page.trail.length ? [breadcrumbs(page.trail)] : [];
	return {
		title: page.title,
		description: page.description,
		canonical: `${ORIGIN}${route.path}`,
		ld: [...site(), ...trail, ...(page.ld ?? []).map((item) => ({'@context': 'https://schema.org', ...item}))]
	};
}

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const meta = (attribute: string, key: string, content: string): string => `<meta data-seo ${attribute}="${key}" content="${escape(content)}" />`;

export function renderHead({title, description, canonical, robots, ld}: Head): string {
	const share = canonical
		? [
				`<link data-seo rel="canonical" href="${escape(canonical)}" />`,
				meta('property', 'og:type', 'website'),
				meta('property', 'og:locale', 'de_DE'),
				meta('property', 'og:site_name', SITE),
				meta('property', 'og:title', title),
				meta('property', 'og:description', description ?? ''),
				meta('property', 'og:url', canonical),
				meta('property', 'og:image', `${ORIGIN}/og.png`),
				meta('name', 'twitter:card', 'summary_large_image'),
				meta('name', 'twitter:title', title),
				meta('name', 'twitter:description', description ?? '')
			]
		: [];
	return [
		`<title data-seo>${escape(title)}</title>`,
		...(description ? [meta('name', 'description', description)] : []),
		...share,
		...(robots ? [meta('name', 'robots', robots)] : []),
		...ld.map((item) => `<script data-seo type="application/ld+json">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>`)
	].join('');
}

export function applyHead(target: Document, head: Head): void {
	target.head.querySelectorAll('title, [data-seo]').forEach((element) => element.remove());
	target.head.insertAdjacentHTML('beforeend', renderHead(head));
}

export function afterNavigation(to: Located, _from?: unknown, failure?: unknown): void {
	if (!failure) applyHead(document, headFor(to));
}
