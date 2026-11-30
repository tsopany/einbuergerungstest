import type { EntityManager } from "@mikro-orm/postgresql";
import { UserMeta } from "@/db/entities";
import { isStateCode, type StateCode } from "#shared/question";

const KEY = "state";

export async function stateFor(em: EntityManager, userId: string): Promise<StateCode | null> {
	const row = await em.findOne(UserMeta, { user_id: userId, key: KEY });
	return isStateCode(row?.value) ? row.value : null;
}

export async function setState(em: EntityManager, userId: string, state: StateCode): Promise<void> {
	await em.upsert(UserMeta, { user_id: userId, key: KEY, value: state });
}
