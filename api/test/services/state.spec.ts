import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserMeta } from "@/db/entities";
import { getEm } from "@/db/orm";
import { setState, stateFor } from "@/services/state";
import { closeOrm, initOrm, resetDatabase, seedUser, withClient } from "#testdb";

describe("state service", () => {
	let userId: string;

	beforeAll(async () => {
		await resetDatabase();
		userId = await withClient((client) => seedUser(client, "state"));
		await initOrm();
	});

	afterAll(closeOrm);

	it("knows no state until one is chosen, then keeps the latest", async () => {
		expect(await stateFor(getEm(), userId)).toBeNull();
		await setState(getEm(), userId, "BY");
		expect(await stateFor(getEm(), userId)).toBe("BY");
		await setState(getEm(), userId, "NW");
		expect(await stateFor(getEm(), userId)).toBe("NW");
	});

	it("ignores a stored value that is not a state", async () => {
		await getEm().nativeUpdate(UserMeta, { user_id: userId, key: "state" }, { value: "XX" });
		expect(await stateFor(getEm(), userId)).toBeNull();
	});
});
