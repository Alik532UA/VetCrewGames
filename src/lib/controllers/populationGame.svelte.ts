import { randomFor } from '#lib/utils/seededRandom.ts';
import { animalsByIds, getRandomAnimals, type Animal } from '#lib/config/population-game.ts';
import { playerData } from '#lib/services/playerData.svelte.ts';
import { GAME_ID } from '#lib/config/menu-games.ts';
import { maxSessionPoints, roundPoints } from '#lib/config/scoring.ts';
import type { RoundOutcome } from '#lib/types/game.ts';

/**
 * Стан гри «Кого більше?»: дошка, вибір картки й правила раунду.
 *
 * Межа з компонентом проведена так: **тут — що станеться**, у `+page.svelte` —
 * **чим це викликано**. Контролер не знає ні про `DragEvent`, ні про
 * `TouchEvent`, ні про клон, який їздить за пальцем; сторінка не знає, за яким
 * правилом картки міняються місцями (SVELTE-CORE-v8 § 3.1, HIGH).
 *
 * Ця межа й пояснює, чому «перетягування» лишилося у сторінці, а «покласти
 * картку в комірку» переїхало сюди: перше — спосіб введення, друге — правило
 * гри. Той самий `dropOnSlot()` викликають і миша, і палець, і подвійний клік,
 * і клавіатура, якщо колись з'явиться.
 *
 * Контролер створює компонент (`new`), а не модуль: партія має гинути разом зі
 * сторінкою, і `reset()` тут відповідає кнопці «Грати знову» (§ 1.4).
 */

/** Звідки взяли картку: з ряду-джерела чи з комірки на дошці. */
export type Place = { type: 'source'; index: number } | { type: 'slot'; index: number };

/**
 * Котрі комірки влучили. Порівнюється ЧИСЕЛЬНІСТЬ, а не `id`: дві тварини з
 * однаковою популяцією дають однаково правильний порядок, і карати за вибір «не
 * тієї» з них було б неправильно. Порожня комірка — не збіг (`undefined`).
 */
export const slotResultsOf = (slots: readonly (Animal | null)[], correctOrder: readonly Animal[]) =>
	slots.map((animal, i) => animal?.population === correctOrder[i]?.population);

/** Перевірений раунд: порядок, який склав гравець, і правильний. */
export interface PopulationRecord {
	slots: (Animal | null)[];
	correctOrder: Animal[];
}

export class PopulationGameController {
	readonly slotCount: number;
	readonly totalRounds: number;

	roundNumber = $state(1);
	roundResults = $state<RoundOutcome[]>([]);
	sessionScore = $state(0);
	gameOver = $state(false);

	/** Картки в ряду-джерелі; `null` — картку звідти вже забрали. */
	sourceAnimals = $state<(Animal | null)[]>([]);
	/** Комірки дошки в порядку, який склав гравець. */
	slots = $state<(Animal | null)[]>([]);
	/** Початковий склад раунду — потрібен, щоб знати «рідне» місце картки. */
	initialSourceAnimals = $state<(Animal | null)[]>([]);
	correctOrder = $state<Animal[]>([]);
	checked = $state(false);
	/**
	 * ПЕРЕВІРЕНІ РАУНДИ — знімком для перегляду (прохання автора 2026-09-26):
	 * порядок гравця й правильний. Доти від минулого раунду лишалося «правильно / ні».
	 */
	history = $state<PopulationRecord[]>([]);

	/** Вибрана картка й місце, звідки її взяли. Спільне для миші, дотику й кліку. */
	picked = $state<Animal | null>(null);
	pickedFrom = $state<Place | null>(null);

	/**
	 * Чи був останній хід ОБМІНОМ (на місці призначення вже щось лежало).
	 * Читає лише анімація переходу: обмін летить дугою, просте перенесення — ні.
	 */
	isSwapping = $state(false);

	allSlotsFilled = $derived(this.slots.every((slot) => slot !== null));

	/** Котрі комірки влучили — лише після перевірки (`slotResultsOf`). */
	slotResults = $derived.by(() =>
		this.checked ? slotResultsOf(this.slots, this.correctOrder) : ([] as boolean[])
	);

	availableAnimals = $derived(
		this.initialSourceAnimals.filter((animal): animal is Animal => animal !== null)
	);

	/**
	 * Максимум за партію.
	 *
	 * Було `totalRounds * slotCount` — по очку за позицію, і це занижувало
	 * максимум на десять балів: раунд без жодної помилки дає ще й
	 * `PERFECT_BONUS`, тобто 3 + 1 = 4. Тепер число бере `maxSessionPoints`, і
	 * надбавка враховується сама.
	 */
	get maxScore(): number {
		return maxSessionPoints(this.slotCount, this.totalRounds);
	}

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

	/** Зерно партії; `undefined` — соло, кожен захід інший. */
	readonly #seed: number | undefined;

	/**
	 * ТРІЙКА З КОЛОДИ КІМНАТИ (`QuizStep.pick`, `utils/quizDeck.ts`) — для розкладу раунду (онлайн раунд один).
	 * Немає або невідоме цим даним (інша збірка) — вибір із власного зерна, як доти.
	 */
	readonly #pick: string | undefined;

	constructor(slotCount = 3, totalRounds = 10, seed?: number, pick?: string) {
		this.#seed = seed;
		this.#pick = pick;
		this.#random = randomFor(seed);
		this.slotCount = slotCount;
		this.totalRounds = totalRounds;
	}

	/** Новий розклад карток. Викликається на старті раунду й на «Грати знову». */
	startRound(): void {
		const picked =
			(this.#pick !== undefined ? animalsByIds(this.#pick.split(',')) : null) ??
			getRandomAnimals(this.slotCount, this.#random);
		this.sourceAnimals = picked;
		this.initialSourceAnimals = [...picked];
		this.slots = Array(this.slotCount).fill(null);
		this.checked = false;
		this.correctOrder = [...picked].sort((a, b) => a.population - b.population);
		this.clearSelection();
	}

	/**
	 * Роздати ПЕРШИЙ раунд, якщо його ще не роздано, — те, що кличе дошка в `onMount`.
	 *
	 * Не `startRound()`: дошка монтується не раз на партію. Перегляд минулого
	 * питання (прохання автора 2026-09-26) знімає живу дошку з екрана, і на
	 * поверненні `startRound()` роздав би поточний раунд наново — інші тварини й
	 * порожні комірки замість складеного. Так само «Грати знову»: `reset()` уже
	 * роздає, і дошка роздавала вдруге.
	 */
	ensureRound(): void {
		if (this.slots.length === 0) this.startRound();
	}

	clearSelection(): void {
		this.picked = null;
		this.pickedFrom = null;
	}

	/**
	 * Клік по картці: вибрати, зняти вибір або поміняти місцями з уже вибраною.
	 * Повертає `true`, якщо хід відбувся, — сторінці це потрібно, щоб не
	 * тлумачити той самий клік іще й як початок перетягування.
	 */
	select(animal: Animal, from: Place): boolean {
		if (this.checked) return false;

		// Вибрано іншу картку — це обмін, а не новий вибір.
		if (this.picked && this.picked.id !== animal.id) {
			return from.type === 'slot' ? this.dropOnSlot(from.index) : this.dropOnSource(from.index);
		}

		if (this.picked?.id === animal.id) this.clearSelection();
		else {
			this.picked = animal;
			this.pickedFrom = from;
		}
		return false;
	}

	dropOnSlot(targetIndex: number): boolean {
		const animal = this.picked;
		const from = this.pickedFrom;
		if (this.checked || !animal || !from) return false;

		this.isSwapping = this.slots[targetIndex] !== null;

		if (from.type === 'slot') {
			this.slots[from.index] = this.slots[targetIndex];
		} else {
			this.sourceAnimals[from.index] = this.slots[targetIndex];
		}
		this.slots[targetIndex] = animal;

		this.clearSelection();
		return true;
	}

	dropOnSource(targetIndex: number): boolean {
		const animal = this.picked;
		const from = this.pickedFrom;
		if (this.checked || !animal || !from) return false;

		this.isSwapping = this.sourceAnimals[targetIndex] !== null;

		if (from.type === 'source') {
			this.sourceAnimals[from.index] = this.sourceAnimals[targetIndex];
		} else {
			this.slots[from.index] = this.sourceAnimals[targetIndex];
		}
		this.sourceAnimals[targetIndex] = animal;

		this.clearSelection();
		return true;
	}

	/**
	 * Подвійний клік: відправити картку туди, де для неї є вільне місце.
	 * З ряду — у першу порожню комірку; з дошки — на своє початкове місце, а
	 * якщо воно зайняте, то в будь-яке вільне.
	 */
	sendToFreeSpot(animal: Animal, from: Place): void {
		if (this.checked) return;
		if (this.picked?.id === animal.id) this.clearSelection();

		if (from.type === 'source') {
			const freeSlot = this.slots.indexOf(null);
			if (freeSlot === -1) return;
			this.isSwapping = false;
			this.slots[freeSlot] = animal;
			this.sourceAnimals[from.index] = null;
			return;
		}

		const home = this.initialSourceAnimals.findIndex((a) => a?.id === animal.id);
		const target =
			home !== -1 && this.sourceAnimals[home] === null ? home : this.sourceAnimals.indexOf(null);
		if (target === -1) return;

		this.isSwapping = false;
		this.sourceAnimals[target] = animal;
		this.slots[from.index] = null;
	}

	/** Перемістити картку в конкретне місце, звідки б вона зараз не була. */
	moveTo(animal: Animal, targetType: 'slot' | 'source', targetIndex: number): void {
		if (this.checked) return;

		const slotIndex = this.slots.findIndex((a) => a?.id === animal.id);
		const sourceIndex =
			slotIndex === -1 ? this.sourceAnimals.findIndex((a) => a?.id === animal.id) : -1;

		const from: Place | null =
			slotIndex !== -1
				? { type: 'slot', index: slotIndex }
				: sourceIndex !== -1
					? { type: 'source', index: sourceIndex }
					: null;
		if (!from) return;
		if (from.type === targetType && from.index === targetIndex) return;

		this.picked = animal;
		this.pickedFrom = from;
		if (targetType === 'slot') this.dropOnSlot(targetIndex);
		else this.dropOnSource(targetIndex);
	}

	/**
	 * Перевірити порядок. Очко за кожну правильну позицію, не за весь раунд.
	 *
	 * `force` — «час вийшов, зарахуй те, що стоїть».
	 *
	 * Умова повного ряду існує для ЛЮДИНИ: без неї один випадковий дотик по
	 * «Перевірити» витрачав би раунд на недороблену дошку. Але коли раунд і так
	 * закінчився, витрачати вже нічого — а гравець, який поставив дві картки з трьох
	 * і не встиг натиснути, інакше дістає нуль за те, що знав. Порожні місця йдуть
	 * як неправильні, і це не окрема арифметика: `slotResults` порівнює чисельність,
	 * а `null?.population` — це `undefined`, тобто не збіг.
	 *
	 * Дозвіл ЯВНИЙ, а не типовий, і саме тому це аргумент, а не знята умова: кнопка
	 * на дошці мусить лишитися вимкненою, доки ряд не повний.
	 */
	check(force = false): void {
		if ((!this.allSlotsFilled && !force) || this.checked) return;
		this.checked = true;

		const correctCount = this.slotResults.filter(Boolean).length;

		let outcome: RoundOutcome = 'incorrect';
		if (correctCount === this.slotCount) outcome = 'correct';
		else if (correctCount > 0) outcome = 'partial';
		this.roundResults.push(outcome);
		this.history.push({
			slots: $state.snapshot(this.slots) as (Animal | null)[],
			correctOrder: $state.snapshot(this.correctOrder) as Animal[]
		});

		if (correctCount > 0) {
			// По очку за слот, надбавка за повний ряд (config/scoring.ts).
			const points = roundPoints(correctCount, this.slotCount);
			this.sessionScore += points;
			playerData.addScore(points);
		}
	}

	nextRound(): void {
		if (this.roundNumber < this.totalRounds) {
			this.roundNumber++;
			this.startRound();
		} else {
			this.#finish();
		}
	}

	/**
	 * Кінець партії — і рекорд гри пишеться РІВНО ТУТ, один раз.
	 *
	 * Перевірка `gameOver` на вході не про обережність: кінець партії настає з
	 * кількох місць (раунди скінчилися, набори скінчилися), і кожне з них раніше
	 * просто ставило прапорець. Рекорд, записаний двічі, зіпсував би `plays` —
	 * тобто число партій, яких не було.
	 */
	#finish(): void {
		if (this.gameOver) return;
		this.gameOver = true;
		playerData.finishGame(GAME_ID.population, this.sessionScore);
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
		this.startRound();
	}
}

/** Те, що дошка «Хто численніший?» читає з гри: і з живої партії, і зі знімка. */
export type PopulationView = Pick<
	PopulationGameController,
	| 'slots'
	| 'sourceAnimals'
	| 'checked'
	| 'slotResults'
	| 'correctOrder'
	| 'availableAnimals'
	| 'allSlotsFilled'
	| 'picked'
	| 'pickedFrom'
	| 'isSwapping'
	| 'select'
	| 'dropOnSlot'
	| 'dropOnSource'
	| 'sendToFreeSpot'
	| 'moveTo'
	| 'check'
	| 'nextRound'
	| 'clearSelection'
	| 'ensureRound'
>;

/** Минулий раунд для дошки — «перевірено», з чисельністю й фактами, і нічого не зсунути. */
export function populationReview(record: PopulationRecord): PopulationView {
	const { slots, correctOrder } = record;
	return {
		slots,
		sourceAnimals: [],
		checked: true,
		slotResults: slotResultsOf(slots, correctOrder),
		correctOrder,
		availableAnimals: [],
		allSlotsFilled: slots.every((slot) => slot !== null),
		picked: null,
		pickedFrom: null,
		isSwapping: false,
		select: () => false,
		dropOnSlot: () => false,
		dropOnSource: () => false,
		sendToFreeSpot: () => {},
		moveTo: () => {},
		check: () => {},
		nextRound: () => {},
		clearSelection: () => {},
		ensureRound: () => {}
	};
}
