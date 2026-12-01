import fs from 'node:fs';
import path from 'node:path';

import {createServer} from 'vite';

type Build = (template: string, paths?: string[]) => Promise<Record<string, string>>;

export async function prerender(dir: string, only?: string[]): Promise<number> {
	const server = await createServer({root: import.meta.dirname, appType: 'custom', server: {middlewareMode: true}, logLevel: 'error'});
	try {
		const {build} = (await server.ssrLoadModule('/src/prerender.ts')) as {build: Build};
		const files = await build(fs.readFileSync(path.join(dir, 'shell.html'), 'utf8'), only);
		for (const [file, content] of Object.entries(files)) {
			const target = path.join(dir, file);
			fs.mkdirSync(path.dirname(target), {recursive: true});
			fs.writeFileSync(target, content);
		}
		return Object.keys(files).length;
	} finally {
		await server.close();
	}
}

if (process.argv[1] === import.meta.filename) console.log(`prerendered ${await prerender(path.resolve(import.meta.dirname, 'dist'))} files`);
