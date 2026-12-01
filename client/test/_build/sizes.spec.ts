import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {render, sizesOf} from '../../sizes';

const png = (width: number, height: number): Buffer => {
	const bytes = Buffer.alloc(24);
	bytes.writeUInt32BE(width, 16);
	bytes.writeUInt32BE(height, 20);
	return bytes;
};

describe('sizes script', () => {
	it('reads the size of every PNG from its header, in file name order, and nothing else', () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sizes-'));
		fs.writeFileSync(path.join(dir, 'b-1.png'), png(375, 488));
		fs.writeFileSync(path.join(dir, 'a-1.png'), png(1000, 714));
		fs.writeFileSync(path.join(dir, 'notes.txt'), 'x');
		expect(sizesOf(dir)).toEqual({'a-1.png': {width: 1000, height: 714}, 'b-1.png': {width: 375, height: 488}});
		expect(Object.keys(sizesOf(dir))).toEqual(['a-1.png', 'b-1.png']);
	});

	it('writes the list with tabs and a closing newline, as the formatter wants it', () => {
		expect(render({'a-1.png': {width: 1, height: 2}})).toBe('{\n\t"a-1.png": {\n\t\t"width": 1,\n\t\t"height": 2\n\t}\n}\n');
	});

	it('matches the list that is checked in', () => {
		const folder = path.resolve(import.meta.dirname, '../../public/images');
		const stored = fs.readFileSync(path.resolve(import.meta.dirname, '../../src/lib/imageSizes.json'), 'utf8');
		expect(stored).toBe(render(sizesOf(folder)));
	});
});
