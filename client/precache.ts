import fs from 'node:fs';
import path from 'node:path';

const SKIPPED = new Set(['sw.js', 'version.json', '404.html', 'robots.txt', 'sitemap.xml']);

const skipped = (file: string): boolean => SKIPPED.has(file) || file.endsWith('index.html') || file === 'shell.html' || file.endsWith('.woff');

function walk(dir: string, base = dir): string[] {
	return fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
		const full = path.join(dir, entry.name);
		return entry.isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join('/')];
	});
}

export function precacheList(dir: string): string[] {
	return ['/shell.html', ...walk(dir).filter((file) => !skipped(file)).map((file) => `/${file}`)].sort((a, b) => a.localeCompare(b));
}

export function writeShell(dir: string): void {
	fs.copyFileSync(path.join(dir, 'index.html'), path.join(dir, 'shell.html'));
}

export function writeWorker(dir: string, commit: string): void {
	const file = path.join(dir, 'sw.js');
	const source = fs.readFileSync(file, 'utf8');
	fs.writeFileSync(file, source.replace("VERSION = 'dev'", `VERSION = ${JSON.stringify(commit)}`).replace('PRECACHE = []', `PRECACHE = ${JSON.stringify(precacheList(dir))}`));
}

export const precachePlugin = (commit: string) => ({
	name: 'precache',
	writeBundle: (options: {dir?: string}) => {
		writeShell(options.dir ?? '');
		writeWorker(options.dir ?? '', commit);
	}
});
