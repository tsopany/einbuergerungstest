// Reads the official BAMF practice site: the 300 general questions (Nordrhein-Westfalen selected, they are the
// same everywhere) and the 10 state questions (Aufgabe 301-310) of every Bundesland. The raw answer section of
// every page is kept, so the site is never scraped twice:
//   bamf_raw/<NNN>.html          Aufgabe 1-300
//   bamf_raw/<CODE>/<NNN>.html   Aufgabe 301-310 of that state
//
//   node data/build/scrape-bamf.mjs        # skips pages already stored
//
// The site shows the question stem as an image, so only the four options and which one is marked
// "richtige Antwort" are read here; build.mjs matches them to the PDF by option text.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Apex, decode } from "./lib-apex.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const rawDir = path.join(here, "bamf_raw");
const TOTAL = 310;
const GENERAL = 300;

export const STATE_CODES = {
	"Baden-Württemberg": "BW",
	Bayern: "BY",
	Berlin: "BE",
	Brandenburg: "BB",
	Bremen: "HB",
	Hamburg: "HH",
	Hessen: "HE",
	"Mecklenburg-Vorpommern": "MV",
	Niedersachsen: "NI",
	"Nordrhein-Westfalen": "NW",
	"Rheinland-Pfalz": "RP",
	Saarland: "SL",
	Sachsen: "SN",
	"Sachsen-Anhalt": "ST",
	"Schleswig-Holstein": "SH",
	Thüringen: "TH",
};

export const fileFor = (n, code) => path.join(rawDir, ...(n > GENERAL ? [code] : []), `${String(n).padStart(3, "0")}.html`);

export function stateIds(html) {
	const select = /<select[^>]*name="P1_BUL_ID"[^>]*>([\s\S]*?)<\/select>/.exec(html)?.[1] ?? "";
	const ids = new Map([...select.matchAll(/<option value="(\d+)"[^>]*>\s*([^<]+?)\s*<\/option>/g)].map((m) => [STATE_CODES[decode(m[2])], m[1]]));
	if (ids.size !== 16 || ids.has(undefined)) throw new Error(`expected the 16 states in the start page, found ${[...ids.keys()].join(",")}`);
	return ids;
}

/** The part of a question page that holds the header and the options. */
export function answerSection(html) {
	const start = html.indexOf('class="RegionHeader"');
	const end = html.indexOf("Gehe zu Aufgabe");
	if (start < 0 || end < 0 || end < start) throw new Error("unexpected page layout");
	return html.slice(start, end);
}

export function rowNumbers(html) {
	const select = /<select[^>]*name="P30_ROWNUM"[^>]*>([\s\S]*?)<\/select>/.exec(html)?.[1] ?? "";
	return new Map([...select.matchAll(/<option value="([^"]*)"[^>]*>\s*(\d+)\s*<\/option>/g)].map((m) => [Number(m[2]), m[1]]));
}

async function scrapeState(apex, start, code, id, numbers) {
	let page = await apex.submit(start, "SUBMIT", { P1_BUL_ID: id });
	const rows = rowNumbers(page);
	if (rows.size !== TOTAL) throw new Error(`${code}: expected ${TOTAL} entries in the question list, found ${rows.size}`);
	for (const n of numbers) {
		if (existsSync(fileFor(n, code))) continue;
		page = await apex.submit(page, "P30_ROWNUM", { P30_ROWNUM: rows.get(n) });
		const header = /Aufgabe\s+(\d+)\s+von\s+(\d+)/.exec(page);
		if (!header || Number(header[1]) !== n || Number(header[2]) !== TOTAL) throw new Error(`${code}: asked for ${n}, got ${header?.[0] ?? "no question"}`);
		mkdirSync(path.dirname(fileFor(n, code)), { recursive: true });
		writeFileSync(fileFor(n, code), `${answerSection(page)}\n`);
	}
	process.stdout.write(`${code} done\n`);
}

async function run() {
	mkdirSync(rawDir, { recursive: true });
	const apex = new Apex();
	const start = await apex.get("f?p=514:1");
	const ids = stateIds(start);
	const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
	await scrapeState(apex, start, "NW", ids.get("NW"), range(1, TOTAL));
	for (const [code, id] of ids) if (code !== "NW") await scrapeState(apex, start, code, id, range(GENERAL + 1, TOTAL));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	await run();
}
