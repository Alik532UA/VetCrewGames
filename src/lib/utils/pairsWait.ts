import type { Member, RoomStatus } from '#lib/net/roomTypes.ts';
import { AWAY_HOLD_DELAY_MS } from '#lib/utils/awayWait.ts';
import { AWAY_WAIT_MS } from '#lib/controllers/turnLimit.ts';

/** Стан матчу «Знайди пару», достатній для обчислення вікна очікування. */
export interface PairsWaitSource {
	readonly status: RoomStatus;
	readonly over: boolean;
	readonly actor: { readonly id: string } | null;
	readonly players: readonly Member[];
	readonly left: readonly string[];
	readonly turnSince: number | null;
}

/** Стан вікна паузи під час зникнення гравця, чия зараз черга. */
export interface PairsWaitView {
	/** Чи показувати вікно очікування (партія на паузі). */
	waiting: boolean;
	/** Гравець, якого чекаємо (той, чия черга); `null`, якщо чекати нема кого. */
	awayActor: Member | null;
	/** Секунди до розблокування «Продовжити без гравця» / «Завершити партію». */
	secondsLeft: number;
	/** Чи може поточний користувач діяти (гравець партії, не глядач і не вибулий). */
	canAct: boolean;
	/** Чи минули 10 секунд і можна продовжити гру без зниклого гравця. */
	canContinueWithout: boolean;
	/** Чи минули 10 секунд і можна завершити партію достроково. */
	canEnd: boolean;
}

/**
 * Облік активної паузи в поточній черзі «Знайди пару».
 *
 * Поки зниклий гравець відсутній і вікно висить, тримає початок паузи; щойно
 * гравець повернувся (або черга змінилася), повертає тривалість для запису
 * ходу `hold` у журнал.
 */
export class PairsHold {
	#since: number | null = null;
	#turnSeq = -1;
	#baseMs = 0;

	/** Оновити стан паузи; повертає `{ round, ms }`, коли пауза в черзі завершилась. */
	follow(
		now: number,
		waiting: boolean,
		turnSeq: number,
		baseMs: number
	): { round: number; ms: number } | null {
		if (this.#since !== null && this.#turnSeq !== turnSeq) {
			this.reset();
		}
		if (!waiting) {
			if (this.#since === null) return null;
			const released = {
				round: this.#turnSeq,
				ms: this.#baseMs + Math.max(0, now - this.#since)
			};
			this.reset();
			return released;
		}
		if (this.#since === null) {
			this.#since = now;
			this.#turnSeq = turnSeq;
			this.#baseMs = baseMs;
		}
		return null;
	}

	/** Скільки мс уже простояла поточна черга разом із активною паузою; `null` — паузи немає. */
	heldNow(now: number, turnSeq: number): number | null {
		if (this.#since === null || this.#turnSeq !== turnSeq) return null;
		return this.#baseMs + Math.max(0, now - this.#since);
	}

	reset(): void {
		this.#since = null;
		this.#turnSeq = -1;
		this.#baseMs = 0;
	}
}

/**
 * Обчислити стан вікна паузи для «Знайди пару».
 *
 * Вікно відкривається лише тоді, коли гравець, чия зараз черга, відсутній у
 * присутності (уже після `AWAY_HOLD_DELAY_MS`), і не відкривається для самого себе.
 */
export function pairsWaitView(
	match: PairsWaitSource | null,
	settledOnline: readonly string[],
	awaySince: Readonly<Record<string, number>>,
	now: number,
	me: string
): PairsWaitView {
	const empty: PairsWaitView = {
		waiting: false,
		awayActor: null,
		secondsLeft: 0,
		canAct: false,
		canContinueWithout: false,
		canEnd: false
	};
	if (!match || match.status !== 'playing' || match.over) return empty;
	const actorId = match.actor?.id;
	if (!actorId || actorId === me || match.left.includes(actorId)) return empty;
	if (settledOnline.includes(actorId)) return empty;

	const awayActor = match.players.find((player) => player.uid === actorId) ?? null;
	if (!awayActor) return empty;

	const droppedAt = awaySince[actorId];
	const waitStart = Math.max(
		droppedAt !== undefined ? droppedAt + AWAY_HOLD_DELAY_MS : now,
		match.turnSince ?? now
	);
	const secondsLeft = Math.max(0, Math.ceil((waitStart + AWAY_WAIT_MS - now) / 1000));
	const canAct = match.players.some((player) => player.uid === me && !match.left.includes(me));

	return {
		waiting: true,
		awayActor,
		secondsLeft,
		canAct,
		canContinueWithout: canAct && secondsLeft === 0,
		canEnd: canAct && secondsLeft === 0
	};
}
