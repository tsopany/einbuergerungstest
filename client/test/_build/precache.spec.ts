import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {precacheList, precachePlugin, writeShell, writeWorker} from '../../precache';

const WORKER = fs.readFileSync(path.resolve(import.meta.dirname, '../../public/sw.js'), 'utf8');

function build(): string {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'precache-'));
	fs.mkdirSync(path.join(dir, 'assets'));
	fs.mkdirSync(path.join(dir, 'images'));
	fs.mkdirSync(path.join(dir, 'fragen/1-x'), {recursive: true});
	for (const file of [
		'index.html',
		'sw.js',
		'version.json',
		'manifest.webmanifest',
		'assets/app-1.js',
		'assets/font-1.woff2',
		'assets/font-1.woff',
		'images/130-1.png',
		'theme-init.js',
		'fragen/1-x/index.html',
		'404.html',
		'robots.txt',
		'sitemap.xml'
	])
		fs.writeFileSync(path.join(dir, file), file === 'sw.js' ? WORKER : 'x');
	return dir;
}

describe('precache', () => {
	it('lists the shell, every built asset and every picture, but not the worker, the version file, fonts a browser with workers never asks for, or the prerendered pages', () => {
		const dir = build();
		expect(precacheList(dir)).toEqual(['/assets/app-1.js', '/assets/font-1.woff2', '/images/130-1.png', '/manifest.webmanifest', '/shell.html', '/theme-init.js']);
	});

	it('keeps the built page as the shell the worker serves, apart from the prerendered start page', () => {
		const dir = build();
		fs.writeFileSync(path.join(dir, 'index.html'), 'template');
		writeShell(dir);
		expect(fs.readFileSync(path.join(dir, 'shell.html'), 'utf8')).toBe('template');
	});

	it('writes the commit and the list into the worker', () => {
		const dir = build();
		writeWorker(dir, 'abc12345');
		const written = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
		expect(written).toContain('VERSION = "abc12345"');
		expect(written).toContain('"/images/130-1.png"');
		expect(written).not.toContain('PRECACHE = []');
	});

	it('runs after the bundle is written, in the output directory it is given', () => {
		const dir = build();
		precachePlugin('feed1234').writeBundle({dir});
		expect(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8')).toContain('"feed1234"');
		expect(fs.readFileSync(path.join(dir, 'shell.html'), 'utf8')).toBe('x');
		expect(precachePlugin('x').name).toBe('precache');
	});
});
