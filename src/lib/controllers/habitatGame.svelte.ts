import { randomFor } from '#lib/utils/seededRandom.ts';
import {
	buildHabitatRound,
	getNextHabitatEntry,
	habitatEntryById,
	type HabitatMode,
	type HabitatRound
} from '#lib/config/habitat-game.ts';
import { playerData } from '#lib/services/playerData.svelte.ts';
import { GAME_ID } from '#lib/config/menu-games.ts';
import { maxRoundPoints, roundPoints } from '#lib/config/scoring.ts';
import type { RoundOutcome } from '#lib/types/game.ts';

/** Як скінчився раунд: усе влучно, частково (без зайвих), чи з помилкою. */
export function outcomeOf(round: HabitatRound, selected: readonly string[]): RoundOutcome {
	const hitAll = round.correct.every((option) => selected.includes(option));
	const noExtras = selected.every((option) => round.correct.includes(option));
	if (hitAll && noExtras) return 'correct';
	if (noExtras) return 'partial';
	return 'incorrect';
}

/** Перевірений раунд: питання про тварину й що гравець вибрав. */
export interface HabitatRecord {
	round: HabitatRound;
	selected: string[];
}

/**
 * Стан гри «Де живем?» (концепція, гра 3).
 *
 * Два підрежими — континенти й біоми — і множинний вибір: лев живе і в
 * Африці, і в Індії. Через це «правильно» тут має три градації, а не дві:
 *
 *  * `correct` — вибрано рівно те, що треба;
 *  * `partial` — усе вибране правильне, але щось пропущено. Це не помилка
 *    знань, це неповна відповідь, і карати за неї нарівні з «не там» було б
 *    неправильно;
 *  * `incorrect` — вибрано щось зайве або не вибрано нічого правильного.
 *
 * Очко дається лише за точну відповідь: інакше «натиснути все підряд» стало
 * б виграшною стратегією.
 */
export class HabitatGameController {
	readonly totalRounds: number;

	/**
	 * Максимум за партію — НАКОПИЧУЄТЬСЯ, а не рахується формулою.
	 *
	 * Тут єдина гра, де розмір раунду змінний: зон у правильній відповіді буває
	 * різна кількість, а раунди тягнуться з пулу по одному (`#next`). Отже
	 * максимум партії невідомий, доки її не зіграно, і формула на кшталт
	 * `maxSessionPoints(parts, rounds)` тут була б вигадкою.
	 *
	 * Побічно це робить число правильним і в тому випадку, коли записи в пулі
	 * скінчилися раніше за раунди: партія завершується, і максимум відповідає
	 * рівно тим раундам, які справді були.
	 */
	maxScore = $state(0);

	/** `null`, доки гравець не обрав підрежим на стартовому екрані. */
	mode = $state<HabitatMode | null>(null);

	round = $state<HabitatRound | null>(null);
	roundNumber = $state(1);
	roundResults = $state<RoundOutcome[]>([]);
	sessionScore = $state(0);
	gameOver = $state(false);

	/** Обране гравцем у поточному раунді. */
	selected = $state<string[]>([]);
	checked = $state(false);
	/**
	 * ПЕРЕВІРЕНІ РАУНДИ — знімком для перегляду (прохання автора 2026-09-26):
	 * тварина, варіанти й що вибрав гравець.
	 */
	history = $state<HabitatRecord[]>([]);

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

	/** Кнопка перевірки має сенс лише тоді, коли щось обрано. */
	canCheck = $derived(!this.checked && this.selected.length > 0);

	outcome = $derived.by<RoundOutcome | null>(() =>
		!this.checked || !this.round ? null : outcomeOf(this.round, this.selected)
	);

	/** Стартовий екран: вибір підрежиму запускає партію. */
	chooseMode(mode: HabitatMode): void {
		this.mode = mode;
		this.roundNumber = 1;
		this.roundResults = [];
		this.history = [];
		this.sessionScore = 0;
		this.maxScore = 0;
		this.gameOver = false;
		this.#used = [];
		this.#next();
	}

	toggle(option: string): void {
		if (this.checked) return;
		this.selected = this.selected.includes(option)
			? this.selected.filter((item) => item !== option)
			: [...this.selected, option];
	}

	check(): void {
		if (!this.canCheck) return;
		this.checked = true;

		const outcome = this.outcome ?? 'incorrect';
		this.roundResults.push(outcome);
		if (this.round) {
			this.history.push({
				round: $state.snapshot(this.round) as HabitatRound,
				selected: [...this.selected]
			});
		}

		/*
		 * Частковий успіх ТЕЖ коштує очок — і це головна зміна в цій грі.
		 *
		 * Доти зараховувався лише бездоганний раунд, тобто гравець, який назвав
		 * чотири зони з пʼяти, діставав рівно те саме, що й той, хто не назвав
		 * жодної. Для гри, яка НАВЧАЄ, це найгірша з можливих відповідей: вона
		 * не відрізняє «майже знаю» від «не знаю».
		 *
		 * Зайвий вибір ВІДНІМАЄ влучний. Інакше найкращою стратегією було б
		 * тицьнути всі зони підряд і зібрати повний бал за незнання. Через це
		 * надбавка за бездоганність приходить рівно тоді, коли влучено все й
		 * зайвого немає, — саме її й рахує `roundPoints`.
		 */
		const correct = this.round?.correct ?? [];
		const hits = this.selected.filter((option) => correct.includes(option)).length;
		const extras = this.selected.length - hits;
		const points = roundPoints(hits - extras, correct.length);

		if (points > 0) {
			this.sessionScore += points;
			playerData.addScore(points);
		}
	}

	nextRound(): void {
		this.roundNumber++;
		this.#next();
	}

	/**
	 * Повертає на стартовий екран — саме там міняється підрежим.
	 *
	 * Те саме зерно — та сама гра, і ПІСЛЯ «грати знову»: генератор створюється
	 * заново. Для соло це нічого не міняє (там він і був `Math.random`), а для
	 * спільної партії робить повтор передбачуваним, а не «майже тим самим».
	 */
	reset(): void {
		this.#random = randomFor(this.#seed);
		this.mode = null;
		this.round = null;
		this.checked = false;
		this.selected = [];
		this.gameOver = false;
		this.roundNumber = 1;
		this.roundResults = [];
		this.history = [];
		this.sessionScore = 0;
		this.maxScore = 0;
		this.#used = [];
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
		playerData.finishGame(GAME_ID.habitat, this.sessionScore);
	}
	#next(): void {
		this.selected = [];
		this.checked = false;

		if (!this.mode || this.roundNumber > this.totalRounds) {
			this.round = null;
			if (this.mode) this.#finish();
			else this.gameOver = false;
			return;
		}

		const entry =
			(this.#pick !== undefined && this.#used.length === 0 ? habitatEntryById(this.#pick) : null) ??
			getNextHabitatEntry(this.#used, this.#random);
		if (!entry) {
			// Записи скінчилися раніше за раунди — партія завершується, а не
			// повторює те саме питання.
			this.round = null;
			this.#finish();
			return;
		}

		this.#used.push(entry.animalId);

		const round = buildHabitatRound(entry, this.mode);
		if (!round) {
			// Для цього підрежиму в запису немає жодної правильної відповіді.
			// Пропускаємо, а не показуємо питання, на яке не можна відповісти.
			this.#next();
			return;
		}

		this.round = round;
		/*
		 * Максимум зростає ТУТ, при показі раунду, а не при відповіді.
		 *
		 * Раунд, на який не відповіли, усе одно був частиною партії: інакше
		 * пропущене питання тихо піднімало б частку правильних відповідей.
		 */
		this.maxScore += maxRoundPoints(round.correct.length);
	}
}

/** Те, що дошка «Де живем?» читає з гри: і з живої партії, і зі знімка. */
export type HabitatView = Pick<
	HabitatGameController,
	'round' | 'selected' | 'checked' | 'canCheck' | 'outcome' | 'toggle' | 'check' | 'nextRound'
>;

/** Минулий раунд для дошки — «перевірено», і змінити вибір нічим. */
export const habitatReview = (record: HabitatRecord): HabitatView => ({
	round: record.round,
	selected: record.selected,
	checked: true,
	canCheck: false,
	outcome: outcomeOf(record.round, record.selected),
	toggle: () => {},
	check: () => {},
	nextRound: () => {}
});
