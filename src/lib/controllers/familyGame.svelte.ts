import { randomFor } from '#lib/utils/seededRandom.ts';
import {
	buildRound,
	getNextPuzzle,
	puzzleById,
	type FamilyRound
} from '#lib/config/family-game.ts';
import type { Animal } from '#lib/config/population-game.ts';
import { playerData } from '#lib/services/playerData.svelte.ts';
import { GAME_ID } from '#lib/config/menu-games.ts';
import { maxSessionPoints, roundPoints } from '#lib/config/scoring.ts';
import type { RoundOutcome } from '#lib/types/game.ts';

/**
 * Стан гри «Хто з іншої родини?» (концепція, гра 5).
 *
 * Правило одне: з чотирьох карток три належать до однієї біологічної групи,
 * і треба клікнути четверту. Після кліку дошка завмирає й показує пояснення —
 * саме воно, а не очко, є метою гри.
 *
 * Контролер створює компонент (`new`), а не модуль: партія має гинути разом
 * зі сторінкою (SVELTE-CORE-v8 § 3.1, § 1.4).
 */
export class FamilyGameController {
	readonly totalRounds: number;

	/** Максимум за партію: раунд бінарний, тобто по `BINARY_POINTS` за кожен. */
	get maxScore(): number {
		return maxSessionPoints(1, this.totalRounds);
	}

	round = $state<FamilyRound | null>(null);
	roundNumber = $state(1);
	roundResults = $state<RoundOutcome[]>([]);
	sessionScore = $state(0);
	gameOver = $state(false);

	/** Картка, яку обрав гравець. `null`, доки він не відповів. */
	chosen = $state<Animal | null>(null);
	/**
	 * ВІДПОВІДАНІ РАУНДИ — знімком для перегляду (прохання автора 2026-09-26):
	 * загадка з тим самим порядком карток і вибір гравця. Доти про минулий раунд
	 * лишалося тільки «правильно / ні».
	 */
	history = $state<FamilyRecord[]>([]);

	/** Набори, показані в цій партії: повторів у межах партії не буває. */
	#used: string[] = [];

	/**
	 * Джерело випадковості ПАРТІЇ — одне на всю партію, а не на раунд.
	 *
	 * Саме тому воно поле, а не виклик у `#next()`: послідовність раундів мусить
	 * відтворюватися цілком. Новий генератор на кожен раунд дав би однакове перше
	 * питання й розбіжність далі — найгірший різновид розбіжності, бо схожий на
	 * робочу гру.
	 *
	 * Без зерна тут `Math.random`: соло-партія має бути іншою щоразу. Із зерном —
	 * та сама гра в усіх учасників, і для цього досить переслати одне число.
	 */
	#random: () => number;

	/**
	 * ПИТАННЯ З КОЛОДИ КІМНАТИ (`QuizStep.pick`, `utils/quizDeck.ts`) — для першого питання партії.
	 * Немає або невідоме цим даним (інша збірка) — вибір із власного зерна, як доти.
	 */
	readonly #pick: string | undefined;

	constructor(totalRounds = 10, seed?: number, pick?: string) {
		this.totalRounds = totalRounds;
		this.#seed = seed;
		this.#pick = pick;
		this.#random = randomFor(seed);
	}

	/** Зерно партії; `undefined` — соло, кожен захід інший. */
	readonly #seed: number | undefined;

	get answered(): boolean {
		return this.chosen !== null;
	}

	/** Чи вгадав гравець. Має сенс лише після відповіді. */
	get isCorrect(): boolean {
		return this.chosen !== null && this.chosen.id === this.round?.oddAnimal.id;
	}

	start(): void {
		this.#next();
	}

	choose(animal: Animal): void {
		if (!this.round || this.answered) return;

		this.chosen = animal;
		const correct = animal.id === this.round.oddAnimal.id;
		this.roundResults.push(correct ? 'correct' : 'incorrect');
		this.history.push({
			round: $state.snapshot(this.round) as FamilyRound,
			chosen: $state.snapshot(animal) as Animal
		});

		if (correct) {
			// Бінарний раунд: три очки за правильну відповідь (config/scoring.ts).
			const points = roundPoints(1, 1);
			this.sessionScore += points;
			playerData.addScore(points);
		}
	}

	nextRound(): void {
		this.roundNumber++;
		this.#next();
	}

	/**
	 * Те саме зерно — та сама гра, і ПІСЛЯ «грати знову»: генератор створюється
	 * заново. Для соло це нічого не міняє (там він і був `Math.random`), а для
	 * спільної партії робить повтор передбачуваним, а не «майже тим самим».
	 */
	reset(): void {
		this.#random = randomFor(this.#seed);
		this.roundNumber = 1;
		this.roundResults = [];
		this.history = [];
		this.sessionScore = 0;
		this.gameOver = false;
		this.#used = [];
		this.#next();
	}

	/**
	 * Кінець партії — і рекорд гри пишеться РІВНО ТУТ, один раз.
	 *
	 * Перевірка `gameOver` на вході не про обережність: партія закінчується з
	 * кількох місць (раунди скінчилися, набори скінчилися), і кожне з них раніше
	 * просто ставило прапорець. Рекорд, записаний двічі, зіпсував би `plays` —
	 * тобто число партій, яких не було.
	 */
	#finish(): void {
		if (this.gameOver) return;
		this.gameOver = true;
		playerData.finishGame(GAME_ID.family, this.sessionScore);
	}
	#next(): void {
		this.chosen = null;

		if (this.roundNumber > this.totalRounds) {
			this.round = null;
			this.#finish();
			return;
		}

		// Наборів менше, ніж могло б знадобитися раундів, тож коли вони
		// вичерпуються — партія просто завершується достроково. Показувати той
		// самий набір удруге гірше: гравець уже знає відповідь.
		const puzzle =
			(this.#pick !== undefined && this.#used.length === 0 ? puzzleById(this.#pick) : null) ??
			getNextPuzzle(this.#used, this.#random);
		if (!puzzle) {
			this.round = null;
			this.#finish();
			return;
		}

		const round = buildRound(puzzle, this.#random);
		if (!round) {
			// Набір посилається на тварину, якої немає в каталозі. Пропускаємо
			// його, а не показуємо порожню картку; інваріант у тесті стежить,
			// щоб таких наборів не було взагалі.
			this.#used.push(puzzle.id);
			this.#next();
			return;
		}

		this.#used.push(puzzle.id);
		this.round = round;
	}
}

/** Відповіданий раунд: загадка тим самим порядком карток і вибір гравця. */
export interface FamilyRecord {
	round: FamilyRound;
	chosen: Animal;
}

/** Те, що дошка читає з гри: і з живої партії, і зі знімка для перегляду. */
export type FamilyView = Pick<
	FamilyGameController,
	'round' | 'chosen' | 'answered' | 'isCorrect' | 'choose' | 'nextRound'
>;

/**
 * Раунд, що вже СКІНЧИВСЯ, для дошки — у стані «відповіли», і натиснути в ньому нічого.
 *
 * `chosen: null` — відповіді не було: у спільній вікторині час вийшов раніше, ніж гравець
 * вибрав (табло між раундами показує розбір і тоді, прохання автора 2026-09-28). Правильним
 * такий раунд не буває.
 */
export const familySettled = (round: FamilyRound, chosen: Animal | null): FamilyView => ({
	round,
	chosen,
	answered: true,
	isCorrect: chosen?.id === round.oddAnimal.id,
	choose: () => {},
	nextRound: () => {}
});

/** Минулий раунд для дошки перегляду: той самий знімок, але вибір тут був завжди. */
export const familyReview = (record: FamilyRecord): FamilyView =>
	familySettled(record.round, record.chosen);
