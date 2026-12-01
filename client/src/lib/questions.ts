import catalogue from '#shared/questions.json';
import sizes from '@/lib/imageSizes.json';
import type {Question} from '#shared/question';

export const questions = catalogue as unknown as Question[];

export const questionById: ReadonlyMap<string, Question> = new Map(questions.map((question) => [question.id, question]));

export const isPictureOptions = (question: Question): boolean => question.images.length === 4 && question.options.every((option, index) => option === `Bild ${index + 1}`);

export const imageUrl = (file: string): string => `/images/${file}`;

export const PAGE_SIZE = 20;

export const imageSize = (file: string): {width: number; height: number} => (sizes as Record<string, {width: number; height: number}>)[file];

export const forState = (name: string): string => (name === 'Saarland' ? 'das Saarland' : name);
