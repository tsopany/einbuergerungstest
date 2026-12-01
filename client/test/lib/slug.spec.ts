import {questionBySlug, questionSlug, slugify, stateBySlug, stateSlug} from '@/lib/slug';
import {questionById, questions} from '@/lib/questions';
import {STATES} from '#shared/ids';

describe('slug', () => {
	it('turns umlauts and ß into ae, oe, ue and ss and everything else into single dashes', () => {
		expect(slugify('Wie viele Bundesländer hat die Bundesrepublik Deutschland?')).toBe('wie-viele-bundeslaender-hat-die-bundesrepublik-deutschland');
		expect(slugify('Straße, Öl & Übung …')).toBe('strasse-oel-uebung');
	});

	it('cuts a long text at a word boundary and never ends on a dash', () => {
		const slug = slugify('In Deutschland können Eltern bis zum 14. Lebensjahr ihres Kindes entscheiden, ob es in der Schule am …');
		expect(slug.length).toBeLessThanOrEqual(60);
		expect(slug).toBe('in-deutschland-koennen-eltern-bis-zum-14-lebensjahr-ihres');
		expect(slugify('x'.repeat(80))).toBe('x'.repeat(60));
		const whole = `${'x'.repeat(30)}-${'y'.repeat(29)}`;
		expect(slugify(`${whole} z`)).toBe(whole);
		expect(slugify(`${whole}y z`)).toBe('x'.repeat(30));
	});

	it('prefixes the lower case id, so every question has its own slug', () => {
		expect(questionSlug(questionById.get('21')!)).toBe('21-welches-ist-das-wappen-der-bundesrepublik-deutschland');
		expect(questionSlug(questionById.get('NW-1')!)).toMatch(/^nw-1-welches-wappen/);
		expect(new Set(questions.map(questionSlug)).size).toBe(questions.length);
	});

	it('keeps every question address as it was, so a change of the text or of the folding shows up here before it breaks indexed links', async () => {
		await expect(`${questions.map(questionSlug).join('\n')}\n`).toMatchFileSnapshot('./slugs.txt');
	});

	it('finds a question by its slug', () => {
		expect(questionBySlug.get(questionSlug(questionById.get('7')!))).toBe(questionById.get('7'));
		expect(questionBySlug.get('7')).toBeUndefined();
	});

	it('has a slug for each of the 16 states', () => {
		expect(stateSlug('Baden-Württemberg')).toBe('baden-wuerttemberg');
		expect(stateBySlug.get('nordrhein-westfalen')).toBe('NW');
		expect(stateBySlug.size).toBe(STATES.length);
	});
});
