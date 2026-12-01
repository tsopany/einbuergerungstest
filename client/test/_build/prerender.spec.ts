import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {prerender} from '../../prerender';

describe('prerender script', () => {
	it('writes the pages, the 404 page, the robots file and the sitemap next to the shell', async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prerender-'));
		fs.writeFileSync(path.join(dir, 'shell.html'), '<html><head><title>Einbürgerungstest</title></head><body><div id="app"></div></body></html>');
		const count = await prerender(dir, ['/', '/impressum']);
		expect(count).toBe(5);
		expect(fs.readFileSync(path.join(dir, 'index.html'), 'utf8')).toContain('<h1>Einbürgerungstest online üben</h1>');
		expect(fs.readFileSync(path.join(dir, 'impressum/index.html'), 'utf8')).toContain('Tsopany DOO');
		expect(fs.readFileSync(path.join(dir, '404.html'), 'utf8')).toContain('Nicht gefunden');
		expect(fs.readFileSync(path.join(dir, 'robots.txt'), 'utf8')).toContain('Disallow: /p/');
		expect(fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8')).toContain('https://einbuergerung.schule/impressum');
		expect(fs.readFileSync(path.join(dir, 'shell.html'), 'utf8')).toContain('<div id="app"></div>');
	});
});
