import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { questionsSchema, STATES } from "../question";

const root = path.resolve(import.meta.dirname, "../..");
const questions = questionsSchema.parse(JSON.parse(readFileSync(path.join(root, "shared/questions.json"), "utf8")));

describe("questions.json", () => {
	it("has the 300 general questions and the 10 of each of the 16 states, one key each", () => {
		expect(questions).toHaveLength(460);
		expect(questions.filter((question) => question.part === "general").map((question) => question.id)).toEqual(
			Array.from({ length: 300 }, (_, index) => String(index + 1)),
		);
		for (const state of STATES)
			expect(
				questions
					.filter((question) => question.part === "state" && question.id.startsWith(`${state.code}-`))
					.map((question) => question.id),
			).toEqual(Array.from({ length: 10 }, (_, index) => `${state.code}-${index + 1}`));
	});

	it("keys question 1 to the freedom of speech", () => {
		const first = questions[0];
		expect(first.text).toContain("offen etwas gegen die Regierung sagen");
		expect(first.options[first.correct]).toBe("hier Meinungsfreiheit gilt.");
	});

	it("has every picture question with its image files, and picture options on the ones that show pictures", () => {
		const pictured = questions.filter((question) => question.images.length);
		expect(pictured.filter((question) => question.part === "general").map((question) => question.id)).toEqual([
			"21",
			"55",
			"70",
			"130",
			"176",
			"181",
			"187",
			"209",
			"216",
			"226",
			"235",
		]);
		for (const question of pictured)
			for (const image of question.images)
				expect(existsSync(path.join(root, "client/public/images", image)), image).toBe(true);
		for (const question of questions.filter((entry) => entry.options.every((option) => /^Bild \d$/.test(option))))
			expect(question.images.length, question.id).toBeGreaterThan(0);
		expect(questions.find((question) => question.id === "209")?.options).toEqual([
			"Bild 1",
			"Bild 2",
			"Bild 3",
			"Bild 4",
		]);
	});

	it("keeps the picture credits the catalogue prints, so the app can show them", () => {
		expect(
			questions
				.filter((question) => question.credit && question.part === "general")
				.map((question) => question.id),
		).toEqual(["55", "70", "130", "181", "216", "235"]);
		expect(questions.find((question) => question.id === "235")?.credit).toBe(
			"© Bundesregierung/Richard Schulze-Vorberg",
		);
	});

	it("ships no English", () => {
		expect(existsSync(path.join(root, "shared/questions_en.json"))).toBe(false);
		expect(existsSync(path.join(root, "client/public/questions_en.json"))).toBe(false);
		expect(JSON.stringify(questions)).not.toMatch(/translation|"en"/);
	});
});
