import { readFileSync } from "node:fs";
import path from "node:path";
import { questionsSchema } from "../question";

const root = path.resolve(import.meta.dirname, "../..");
const questions = questionsSchema.parse(JSON.parse(readFileSync(path.join(root, "shared/questions.json"), "utf8")));
const build = (await import(path.join(root, "data/build/build.mjs"))) as {
	norm: (text: string) => string;
	pairOptions: (pdf: string[], bamf: string[]) => number[] | null;
	parseBamf: (html: string) => { n: number; options: { text: string; correct: boolean }[] };
};

const pad = (n: number): string => String(n).padStart(3, "0");

function pageOf(id: string): { n: number; file: string } {
	const [code, number] = id.split("-");
	if (!number) return { n: Number(id), file: path.join(root, "data/build/bamf_raw", `${pad(Number(id))}.html`) };
	const n = 300 + Number(number);
	return { n, file: path.join(root, "data/build/bamf_raw", code, `${pad(n)}.html`) };
}

function bamfKey(id: string, options: string[]): number {
	const { n, file } = pageOf(id);
	const page = build.parseBamf(readFileSync(file, "utf8"));
	expect(page.n, id).toBe(n);
	const marked = page.options.findIndex((option) => option.correct);
	const exact = options.findIndex((option) => build.norm(option) === build.norm(page.options[marked].text));
	if (exact >= 0) return exact;
	const pairs = build.pairOptions(
		options,
		page.options.map((option) => option.text),
	);
	expect(pairs, `${id}: options of the site and the catalogue cannot be paired`).not.toBeNull();
	return (pairs as number[])[marked];
}

describe("answer keys", () => {
	it("has one marked answer and four options on every stored BAMF page", () => {
		for (const question of questions) {
			const page = build.parseBamf(readFileSync(pageOf(question.id).file, "utf8"));
			expect(page.options, question.id).toHaveLength(4);
			expect(
				page.options.filter((option) => option.correct),
				question.id,
			).toHaveLength(1);
		}
	});

	it("keys every one of the 460 questions to the answer the BAMF site marks", () => {
		const wrong = questions
			.filter((question) => bamfKey(question.id, question.options) !== question.correct)
			.map((question) => question.id);
		expect(wrong).toEqual([]);
	});

	it("would notice a key that was moved to another option", () => {
		const first = questions[0];
		expect(bamfKey(first.id, first.options)).toBe(first.correct);
		expect(bamfKey(first.id, first.options)).not.toBe((first.correct + 1) % 4);
	});
});
