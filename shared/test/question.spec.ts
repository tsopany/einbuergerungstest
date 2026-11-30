import {
	compareIds,
	EXAM,
	idNumber,
	isQuestionId,
	CATALOGUE_COUNT,
	QUESTION_COUNT_PER_STATE,
	questionIds,
	STATES,
	questionSchema,
	questionsSchema,
} from "../question";

const sample = {
	id: "1",
	part: "general",
	text: "In Deutschland dürfen Menschen offen etwas gegen die Regierung sagen, weil …",
	options: ["a", "b", "c", "d"],
	correct: 3,
	images: [],
};

describe("question ids", () => {
	it.each([
		["1", "general", 1],
		["300", "general", 300],
		["NW-1", "state", 1],
		["NW-10", "state", 10],
		["BY-10", "state", 10],
	])("reads %s", (id, part, number) => {
		expect(idNumber(id)).toMatchObject({ part, number });
		expect(isQuestionId(id)).toBe(true);
	});

	it.each(["0", "301", "NW-0", "NW-11", "XX-1", "BY-11", "BY-0", "nw-1", "x", "", "1.5", "1000"])(
		"rejects %j",
		(id) => {
			expect(idNumber(id)).toBeNull();
			expect(isQuestionId(id)).toBe(false);
		},
	);
});

describe("question schema", () => {
	it("accepts a well formed question", () => {
		expect(questionSchema.parse(sample)).toEqual(sample);
		expect(questionSchema.safeParse({ ...sample, id: "NW-3", part: "state", images: ["NW-3-1.png"] }).success).toBe(
			true,
		);
	});

	it.each([
		["a key outside 0-3", { correct: 4 }],
		["three options", { options: ["a", "b", "c"] }],
		["an empty text", { text: "  " }],
		["an id that does not match its part", { part: "state" }],
		["an unknown image name", { images: ["../etc/passwd"] }],
	])("rejects %s", (_name, patch) => {
		expect(questionSchema.safeParse({ ...sample, ...patch }).success).toBe(false);
	});

	it("needs exactly 460 distinct questions", () => {
		const all = [
			...Array.from({ length: 300 }, (_, index) => ({ ...sample, id: String(index + 1) })),
			...STATES.flatMap((state) =>
				Array.from({ length: 10 }, (_, index) => ({
					...sample,
					id: `${state.code}-${index + 1}`,
					part: "state",
				})),
			),
		];
		expect(all).toHaveLength(CATALOGUE_COUNT);
		expect(questionsSchema.safeParse(all).success).toBe(true);
		expect(questionsSchema.safeParse(all.slice(1)).success).toBe(false);
		expect(questionsSchema.safeParse([...all.slice(1), all[1]]).success).toBe(false);
	});
});

describe("exam rules", () => {
	it("is 30 general + 3 state questions, pass mark 17 of 33, 60 minutes", () => {
		expect(EXAM).toEqual({ total: 33, general: 30, state: 3, minutes: 60, passMark: 17 });
		expect(EXAM.general + EXAM.state).toBe(EXAM.total);
	});
});

describe("catalogue order", () => {
	it("lists the 300 general ids and the 10 of the chosen state, general first", () => {
		const ids = questionIds("BY");
		expect(ids).toHaveLength(QUESTION_COUNT_PER_STATE);
		expect(ids.slice(0, 2)).toEqual(["1", "2"]);
		expect(ids.at(-1)).toBe("BY-10");
		expect(ids.some((id) => id.startsWith("NW-"))).toBe(false);
		expect(ids.every((id) => isQuestionId(id))).toBe(true);
	});

	it("knows the 16 states, each with a distinct two-letter code", () => {
		expect(STATES).toHaveLength(16);
		expect(new Set(STATES.map((state) => state.code)).size).toBe(16);
	});

	it("sorts by number, general before state, then by state code, and falls back to text for strangers", () => {
		expect(["NW-2", "10", "NW-1", "9", "300", "BY-5"].sort(compareIds)).toEqual([
			"9",
			"10",
			"300",
			"BY-5",
			"NW-1",
			"NW-2",
		]);
		expect(compareIds("a", "b")).toBeLessThan(0);
		expect(compareIds("1", "x")).not.toBe(0);
	});
});
