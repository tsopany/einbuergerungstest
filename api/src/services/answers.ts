import { UniqueConstraintViolationException } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import { Answers } from "@/db/entities";
import { NotFoundError } from "@/errors";
import { questionById } from "@/services/questions";

export type AnswerSource = "practice" | "weak" | "easy";

export type NewAnswer = {
	questionId: string;
	chosen: number;
	source: AnswerSource;
	clientId?: string;
	answeredAt?: number;
};

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_AHEAD_MS = 60 * 1000;

const answeredAtOf = (given: number | undefined, now: Date): Date =>
	given !== undefined && given >= now.getTime() - MAX_AGE_MS && given <= now.getTime() + MAX_AHEAD_MS
		? new Date(given)
		: now;

export async function recordAnswer(em: EntityManager, userId: string, input: NewAnswer, now = new Date()) {
	const question = questionById.get(input.questionId);
	if (!question) throw new NotFoundError("Unknown question", "unknown_question");
	const correct = input.chosen === question.correct;
	const result = { correct, correctIndex: question.correct };
	try {
		await em.insert(Answers, {
			user_id: userId,
			question_id: question.id,
			chosen: input.chosen,
			correct,
			source: input.source,
			client_id: input.clientId,
			answered_at: answeredAtOf(input.answeredAt, now),
		});
	} catch (error) {
		if (!(error instanceof UniqueConstraintViolationException)) throw error;
	}
	return result;
}

export async function listAnswers(em: EntityManager, userId: string) {
	const rows = await em.find(Answers, { user_id: userId }, { orderBy: { answered_at: "asc", id: "asc" } });
	return rows.map((row) => ({
		questionId: row.question_id,
		chosen: row.chosen,
		correct: row.correct,
		answeredAt: row.answered_at.getTime(),
		source: row.source,
		examId: row.exam_id ?? null,
	}));
}
