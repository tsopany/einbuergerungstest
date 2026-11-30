export const GENERAL_COUNT = 300;
export const STATE_COUNT = 10;
export const QUESTION_COUNT_PER_STATE = GENERAL_COUNT + STATE_COUNT;

export const STATES = [
	{ code: "BW", name: "Baden-Württemberg" },
	{ code: "BY", name: "Bayern" },
	{ code: "BE", name: "Berlin" },
	{ code: "BB", name: "Brandenburg" },
	{ code: "HB", name: "Bremen" },
	{ code: "HH", name: "Hamburg" },
	{ code: "HE", name: "Hessen" },
	{ code: "MV", name: "Mecklenburg-Vorpommern" },
	{ code: "NI", name: "Niedersachsen" },
	{ code: "NW", name: "Nordrhein-Westfalen" },
	{ code: "RP", name: "Rheinland-Pfalz" },
	{ code: "SL", name: "Saarland" },
	{ code: "SN", name: "Sachsen" },
	{ code: "ST", name: "Sachsen-Anhalt" },
	{ code: "SH", name: "Schleswig-Holstein" },
	{ code: "TH", name: "Thüringen" },
] as const;

export const DEFAULT_STATE = "NW";

export type StateCode = (typeof STATES)[number]["code"];

export const STATE_CODES = STATES.map((state) => state.code) as [StateCode, ...StateCode[]];
export const CATALOGUE_COUNT = GENERAL_COUNT + STATES.length * STATE_COUNT;

export const EXAM = { total: 33, general: 30, state: 3, minutes: 60, passMark: 17 } as const;

const ID = /^(?:(\d{1,3})|([A-Z]{2})-(\d{1,2}))$/;

export const isStateCode = (code: unknown): code is StateCode => STATE_CODES.includes(code as StateCode);

export type ParsedId = { part: "general"; number: number } | { part: "state"; number: number; state: StateCode };

export const idNumber = (id: string): ParsedId | null => {
	const match = ID.exec(id);
	if (!match) return null;
	if (match[1]) {
		const number = Number(match[1]);
		return number >= 1 && number <= GENERAL_COUNT ? { part: "general", number } : null;
	}
	const number = Number(match[3]);
	return isStateCode(match[2]) && number >= 1 && number <= STATE_COUNT
		? { part: "state", number, state: match[2] }
		: null;
};

export const questionIds = (state: StateCode): string[] => [
	...Array.from({ length: GENERAL_COUNT }, (_, index) => String(index + 1)),
	...Array.from({ length: STATE_COUNT }, (_, index) => `${state}-${index + 1}`),
];

export const stateOf = (id: string): StateCode | null => {
	const parsed = idNumber(id);
	return parsed?.part === "state" ? parsed.state : null;
};

export const compareIds = (a: string, b: string): number => {
	const left = idNumber(a);
	const right = idNumber(b);
	if (!left || !right) return a.localeCompare(b);
	if (left.part !== right.part) return left.part === "general" ? -1 : 1;
	if (left.part === "state" && right.part === "state" && left.state !== right.state)
		return left.state.localeCompare(right.state);
	return left.number - right.number;
};

export const isQuestionId = (id: string): boolean => idNumber(id) !== null;
