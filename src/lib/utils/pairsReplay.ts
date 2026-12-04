import type { Member, Move, RoomSnapshot } from '#lib/net/roomTypes.ts';
import type { MemoryPlayer } from '#lib/controllers/memoryGame.svelte.ts';
import { isAwayActionLegal, isStallActionLegal, type TurnState } from '#lib/controllers/turnLimit.ts';

/** Годинник для витримки показу пари на екрані. */
export interface PeekClock {
	now(): number;
	/** Викликати через `ms`. Повертає скасування. */
	after(ms: number, run: () => void): () => void;
}

export const REAL_CLOCK: PeekClock = {
	now: () => Date.now(),
	after: (ms, run) => {
		const id = setTimeout(run, ms);
		return () => clearTimeout(id);
	}
};

/** Пропускає чергу гравців, які вибули (`left`), поки не дійде до активного. */
export function skipLeftTurns(
	left: readonly string[],
	playerCount: number,
	currentId: () => string | undefined,
	passTurn: () => void
): void {
	if (left.length >= playerCount) return;
	for (let step = 0; step < playerCount; step += 1) {
		const actor = currentId();
		if (actor === undefined || !left.includes(actor)) return;
		passTurn();
	}
}

/** Опис роздачі: зміна будь-якої частини вимагає перероздати дошку й прокрутити журнал. */
export const dealKey = (snapshot: RoomSnapshot, players: readonly Member[]): string =>
	JSON.stringify({
		seed: snapshot.info.seed,
		config: snapshot.info.config,
		players: players.map((player) => player.uid)
	});

/** Гравці для контролера памʼяті, із позначкою `local` лише для себе. */
export const memoryPlayersOf = (players: readonly Member[], me: string): MemoryPlayer[] =>
	players.map((member) => ({
		id: member.uid,
		nameKey: 'memory.you',
		name: member.name,
		score: 0,
		local: member.uid === me
	}));

/** Підпис ходу без серверного часу — для виявлення відкату вже застосованих ходів. */
export const moveSignature = (move: Move): string =>
	`${move.by}|${move.type}|${JSON.stringify(move.payload ?? null)}`;

/**
 * Перевіряє, чи переписано вже застосовані ходи журналу або уточнено серверний час.
 */
export function findRewritten(
	moves: readonly Move[],
	applied: number,
	appliedSigs: readonly string[],
	appliedAt: ReadonlyArray<number | undefined>
): { kind: 'moves' | 'time'; kept: number } | null {
	if (applied === 0) return null;
	const bySeq: Array<Move | undefined> = [];
	for (const move of moves) if (move.seq <= applied) bySeq[move.seq] = move;
	let retimed = false;
	for (let seq = 1; seq <= applied; seq += 1) {
		const move = bySeq[seq];
		if (move === undefined || moveSignature(move) !== appliedSigs[seq - 1]) {
			return { kind: 'moves', kept: seq - 1 };
		}
		retimed ||= move.at !== appliedAt[seq - 1];
	}
	return retimed ? { kind: 'time', kept: applied } : null;
}

/** Нове значення паузи `turnHeldMs` після ходу `hold` (або `null`, якщо хід не стосується черги). */
export function applyHoldMove(
	move: Move,
	players: readonly Member[],
	left: readonly string[],
	turnSeq: number,
	currentHoldMs: number
): number | null {
	if (!players.some((player) => player.uid === move.by) || left.includes(move.by)) return null;
	const round = move.payload?.round;
	const ms = move.payload?.ms;
	if (typeof round !== 'number' || typeof ms !== 'number' || ms <= 0 || round !== turnSeq) {
		return null;
	}
	return Math.max(currentHoldMs, Math.min(ms, 86_400_000));
}

/** Чи законний хід `drop` (виключення зниклого гравця через 10 с). */
export function dropTarget(move: Move, state: TurnState, left: readonly string[]): string | null {
	const target = move.payload?.uid;
	if (typeof target !== 'string' || target !== state.actorId || left.includes(target)) return null;
	return isAwayActionLegal(move, state) ? target : null;
}

/** Чи законний хід `end` (із вікна паузи через 10 с або після 90 с застою). */
export function isEndMoveLegal(move: Move, state: TurnState): boolean {
	const target = move.payload?.uid;
	if (typeof target === 'string') {
		return target === state.actorId && isAwayActionLegal(move, state);
	}
	return isStallActionLegal(move, state);
}
