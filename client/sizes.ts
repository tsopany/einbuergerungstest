import fs from 'node:fs';
import path from 'node:path';

export type Sizes = Record<string, {width: number; height: number}>;

export function sizesOf(dir: string): Sizes {
	const files = fs
		.readdirSync(dir)
		.filter((file) => file.endsWith('.png'))
		.sort((a, b) => a.localeCompare(b));
	return Object.fromEntries(
		files.map((file) => {
			const bytes = fs.readFileSync(path.join(dir, file));
			return [file, {width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20)}];
		})
	);
}

export const render = (sizes: Sizes): string => `${JSON.stringify(sizes, null, '\t')}\n`;

if (process.argv[1] === import.meta.filename) fs.writeFileSync(path.resolve(import.meta.dirname, 'src/lib/imageSizes.json'), render(sizesOf(path.resolve(import.meta.dirname, 'public/images'))));
