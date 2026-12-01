import fs from 'node:fs';
import path from 'node:path';

import {forState, imageSize, imageUrl, isPictureOptions, questionById, questions} from '@/lib/questions';

describe('questions', () => {
	it('holds the whole catalogue by id', () => {
		expect(questions).toHaveLength(460);
		expect(questionById.get('1')?.options[questionById.get('1')!.correct]).toBe('hier Meinungsfreiheit gilt.');
		expect(questionById.get('NW-1')?.part).toBe('state');
		expect(questionById.get('BY-10')?.part).toBe('state');
	});

	it('tells picture options (four pictures) from a single picture with text options', () => {
		expect(isPictureOptions(questionById.get('21')!)).toBe(true);
		expect(isPictureOptions(questionById.get('55')!)).toBe(false);
		expect(isPictureOptions(questionById.get('1')!)).toBe(false);
	});

	it('serves pictures from the public images folder', () => {
		expect(imageUrl('21-1.png')).toBe('/images/21-1.png');
	});

	it('puts the article in front of Saarland and of no other state', () => {
		expect(forState('Saarland')).toBe('das Saarland');
		expect(forState('Bayern')).toBe('Bayern');
	});

	it('knows the size of every picture, as the PNG itself says', () => {
		const folder = path.resolve(import.meta.dirname, '../../public/images');
		const files = fs.readdirSync(folder);
		expect(files.length).toBeGreaterThan(0);
		for (const file of files) {
			const bytes = fs.readFileSync(path.join(folder, file));
			expect(imageSize(file)).toEqual({width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20)});
		}
		expect(questions.flatMap((question) => question.images).every((file) => imageSize(file))).toBe(true);
	});
});
