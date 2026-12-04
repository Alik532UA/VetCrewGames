import { envelopeOf } from '#lib/utils/roomEnvelope.ts';
import { RoomEnvelopeState } from './roomEnvelopeState.svelte';
import { MemoryGameController, type MemoryPlayer } from './memoryGame.svelte';
import type { Member, Move, RoomSnapshot, RoomTransport } from '#lib/net/roomTypes.ts';
import { partyOf } from '#lib/utils/roster.ts';
import { roomLayoutOf } from '#lib/config/memory-game.ts';
import {
	AWAY_WAIT_MS,
	isStallActionLegal,
	TURN_LIMIT_MS,
	yieldReadyAt,
	type TurnState
} from './turnLimit';
import { takeLead } from './takeLead';
import { logService } from '#lib/services/logService.svelte.ts';
import {
	applyHoldMove,
	dealKey,
	dropTarget,
	findRewritten,
	isEndMoveLegal,
	memoryPlayersOf,
	moveSignature,
	REAL_CLOCK,
	skipLeftTurns,
	type PeekClock
} from '#lib/utils/pairsReplay.ts';

export type { PeekClock };

/**
 * Скільки невдала пара лишається на екрані, перш ніж перегорнутися.
 *
 * Живе ТУТ, а не на сторінці, бо тепер це число читають двоє: таймер того, чия
 * черга, і затримка застосування чужого перегортання. Два числа розійшлися б, і
 * розходження виглядало б як мигання.
 */
export const PEEK_MS = 1200;

/**
 * Спільна партія «Знайди пару»: журнал ходів → правила гри.
 *
 * Адаптер між конвертом кімнати (`net/roomTypes`) і контролером, який уже вміє
 * все потрібне: роздати колоду із зерна, тримати список гравців, приймати хід
 * даними. Мережі тут немає — є транспорт, і в тестах він живе в памʼяті.
 *
 * **Місцевий стан НІКОЛИ не змінюється кліком.** Тап дописує хід у журнал, а
 * дошка ворухнеться тоді, коли хід приїде назад. Це не педантизм: оптимістична
 * зміна вимагала б потім примиряти два стани — і саме на цьому в MindStep
 * виросли захисні періоди, прапорці «перемогу вже оголошено» й комментарі «FIX:
 * race condition». База відбиває власний запис одразу, тож на око різниці немає.
 *
 * **Відлуння власного запису теж нікого не розводить.** Firebase показує мій хід
 * одразу, до відповіді бази; якщо база його відкинула, на тому самому номері
 * з'являється чужий. Такий знімок переписує вже застосоване, і дошка роздається
 * й прокручується заново — див. `#rewritten`.
 *
 * **Незаконний хід нікого не розводить.** Правила застосування однакові в усіх:
 * хід не від того, чия черга, відкидається — отже, відкидається В УСІХ. Тому
 * учасник, який спробує зіграти позачергово, не зламає партію: його хід просто
 * нічого не означає, і всі бачать це однаково.
 */
export class PairsMatch extends RoomEnvelopeState {
	readonly game = new MemoryGameController();

	/** Скільки ходів журналу вже застосовано до дошки. */
	applied = $state(0);
	/**
	 * Хто пішов НАЗОВСІМ — із журналу (хід `leave`). Їхні черги пропускаються.
	 *
	 * Склад заморожено, тож той, хто пішов, лишається в партії з рахунком і
	 * місцем у черзі; доти кожна його черга коштувала решті півтори хвилини й
	 * ручне «забрати хід» (аудит 2026-09-24).
	 */
	left = $state<string[]>([]);

	/**
	 * Серверний час, від якого йде відлік поточної черги.
	 *
	 * Це `at` останнього застосованого ходу, а на початку партії — `startedAt`
	 * кімнати. Обидві позначки ставить сервер, тож усі учасники рахують межу
	 * очікування від того самого числа. `null` означає «межі ще немає»: партія не
	 * почалася або кімнату створила збірка, старша за це поле.
	 */
	turnSince = $state<number | null>(null);
	/** Номер ходу (`seq`), на якому почалася поточна черга (`0` — старт партії). */
	turnSeq = $state(0);
	/** Скільки мс поточна черга простояла на паузі (`hold`). */
	turnHeldMs = $state(0);

	/**
	 * Хто завершив партію, не дограючи. `null` — партія йде або дограна до кінця.
	 *
	 * **Чому це стан МАТЧУ, а не поле кімнати.** Перевести кімнату в `over` має
	 * право лише господар — а лишається на дошці частіше саме ГІСТЬ: пішов той,
	 * хто роздавав. Дати гостю право писати `info.status` означало б дати йому
	 * право закінчити партію, у якій він програє.
	 *
	 * Тому завершення — ХІД у журналі, як і `yield`: його однаково перевіряють
	 * усі, і законний він рівно тоді, коли межа очікування вийшла. Побічно з
	 * цього виходить те, чого полем не отримати: гість, що вернувся, побачить
	 * причину завершення, а не просто скінчену партію.
	 */
	endedBy = $state<string | null>(null);

	readonly #me: string;
	readonly #transport: RoomTransport;
	/** Опис партії, з якого роздано поточну дошку. Зміна = роздати заново. */
	#dealt = '';

	/**
	 * ВИТРИМКА ПОКАЗУ: коли пара стала видною САМЕ ТУТ, і чим її відміряти.
	 *
	 * ## Дефект, який це лікує
	 *
	 * Скарга автора: «іноді хід противника показується на пару мілісекунд;
	 * очікуваний результат — хід противника повноцінно показується, якість
	 * інтернету не впливає на швидкість зникнення карток, не можна впливати на
	 * інших гравців».
	 *
	 * Причин було дві, і обидві в тому, що момент перегортання приходив МЕРЕЖЕЮ:
	 *
	 *  * той, чия черга, міг зняти пару одразу — тап по третій картці посилає
	 *    `peek`. Тобто швидкий суперник вирішував, скільки я дивлюся на його
	 *    пару, і міг звести це до нуля;
	 *  * навіть без цього видиме вікно дорівнювало `PEEK_MS` мінус різниця
	 *    затримок: обидва `flip` доїжджають до мене пізніше, ніж до нього, а
	 *    `peek` — майже одночасно. На поганому звʼязку три ходи приїжджають одним
	 *    пакетом, і пара не малюється взагалі — усі три застосовуються в одному
	 *    такті.
	 *
	 * ## Як лікується
	 *
	 * Журнал лишається правдою: `peek` і далі хід, і саме він передає чергу. Але
	 * ЗАСТОСУВАННЯ цього ходу відкладається, поки пара не побула на екрані свій
	 * час — за МІСЦЕВИМ годинником, від миті, коли її намалювали ТУТ.
	 *
	 * Наступні ходи чекають разом із ним, і це правильно: перша картка наступного
	 * гравця не мусить зʼявлятися раніше, ніж я побачив попередню пару.
	 *
	 * Витримка не діє, коли ми НАЗДОГАНЯЄМО журнал (пізній учасник,
	 * перезавантаження): там `peek` не останній хід, а світ поїхав далі — і
	 * дивитися на ті пари вже нікому. Інакше новачок відпрацьовував би всю партію
	 * в реальному часі.
	 */
	#shownAt: number | null = null;
	/**
	 * Скільки ходів ЦЯ дошка вже показала до перепрогону: їхні пари свій час
	 * відбули, і тримати їх удруге не можна (аудит 2026-09-26). Власний `peek`
	 * приїжджає двічі — з оцінкою SDK і з серверним часом, — і другий приїзд
	 * перепрогонює журнал. Доти перепрогін ставив `#shownAt` на «зараз» і тримав
	 * уже закриту невдалу пару ще 1,2 с: картки розкривалися знову, черга
	 * верталася до того, хто пару закрив, а його тап у цю мить ішов у журнал
	 * дублем на зайнятий номер.
	 */
	#shown = 0;
	#retry: (() => void) | null = null;
	/** Підписи застосованих ходів: `[seq - 1]` — хід номер `seq`. Див. `#rewritten`. */
	#appliedSigs: string[] = [];
	/** Серверний час застосованих ходів — тим самим індексом. */
	#appliedAt: Array<number | undefined> = [];
	#last: RoomSnapshot | null = null;
	readonly #clock: PeekClock;

	constructor(me: string, transport: RoomTransport, clock: PeekClock = REAL_CLOCK) {
		super();
		this.#me = me;
		this.#transport = transport;
		this.#clock = clock;
	}

	/** Підписка на кімнату. Повертає відписку — просто в `onMount`. */
	listen(): () => void {
		const off = this.#transport.watch(
			(snapshot) => this.#apply(snapshot),
			(why) => (this.gone = why)
		);
		return () => {
			// Відкладене перегортання знімається разом із підпискою: інакше воно
			// спрацювало б уже на сторінці, з якої пішли.
			this.#retry?.();
			this.#retry = null;
			off();
		};
	}

	/**
	 * Гравці партії — із ЗАМОРОЖЕНОГО складу, у порядку черги; глядачі в черзі не
	 * стоять. Вихід чи повернення учасника посеред партії цього списку не міняє,
	 * тож і дошки не перероздає (`utils/roster.ts`).
	 */
	get players(): Member[] {
		return partyOf(this.members, this.roster ?? undefined);
	}

	get iAmSpectator(): boolean {
		return !this.players.some((player) => player.uid === this.#me);
	}

	/**
	 * Партія скінчилася — дограна до кінця АБО завершена через стояння.
	 *
	 * Одне питання, одна відповідь. Доти екран питав `game.gameOver`, і після
	 * появи `end` цього стало не досить: дошка з незібраними парами не «gameOver»,
	 * а партії вже немає.
	 */
	get over(): boolean {
		return this.game.gameOver || this.endedBy !== null;
	}

	/**
	 * ХТО ПЕРЕМІГ. `null` — нічия або партія ще йде.
	 *
	 * Рахується з дошки, а не пишеться в базу: усі застосовують ті самі ходи, тож
	 * усі отримають ту саму відповідь, а поле в кімнаті було б другим джерелом
	 * правди про те саме.
	 *
	 * Тут, а не в `OnlineRoom`: те саме число потрібне і екрану, і нарахуванню
	 * балів у кінці партії, а дві копії цієї арифметики розійшлися б непомітно —
	 * кожна виглядала б правильною окремо.
	 */
	get winnerUid(): string | null {
		if (!this.over) return null;
		const scoreOf = (uid: string) => this.game.players.find((p) => p.id === uid)?.score ?? 0;
		const best = Math.max(...this.players.map((player) => scoreOf(player.uid)));
		const top = this.players.filter((player) => scoreOf(player.uid) === best);
		return top.length === 1 ? top[0].uid : null;
	}

	/** Партія скінчилася нічиєю. Пар парна кількість, тож це не рідкість. */
	get drawn(): boolean {
		return this.over && this.winnerUid === null;
	}

	/** Чи переміг саме я. */
	get iWon(): boolean {
		return this.winnerUid === this.#me;
	}

	/** Чий зараз хід. `null` — партія не почалася або скінчилася. */
	get actor(): MemoryPlayer | null {
		if (this.status !== 'playing' || this.over) return null;
		return this.game.current ?? null;
	}

	get myTurn(): boolean {
		return this.actor?.id === this.#me;
	}

	/**
	 * Відкрити картку. Нічого не малює — лише дописує хід.
	 *
	 * Перевірка черги стоїть і тут, і при застосуванні, і це не дублювання: тут
	 * вона береже мережу від безглуздих записів, там — партію від чужих.
	 *
	 * **Поки дошка чекає на перегортання, клік ПЕРЕГОРТАЄ, а не відкриває.**
	 *
	 * У соло третя картка навмисно гортає невдалу пару одразу: хто вже все
	 * запамʼятав, не мусить чекати таймера. У спільній партії те саме правило
	 * оберталося на дірку: перегортання передає хід СУПЕРНИКОВІ, і та сама третя
	 * картка ставала його першою — вибраною мною. Тобто я грав за нього.
	 *
	 * Тому швидкість лишається, а дірка зникає: клік означає «я подивився, далі»,
	 * і хід іде наступному чистим.
	 */
	async flip(index: number): Promise<void> {
		if (!this.myTurn) return;
		if (this.game.awaitingPeek) {
			await this.resolve();
			return;
		}
		await this.#send('flip', { index });
	}

	/**
	 * Прибрати невдалу пару й передати хід.
	 *
	 * У соло це робить таймер сторінки. У спільній партії — ТОЙ САМИЙ гравець,
	 * чия черга, і теж ходом: два таймери на двох пристроях спрацювали б у різні
	 * миті, і дошки розійшлися б рівно на той час, поки один уже перегорнув, а
	 * другий ще ні.
	 */
	async resolve(): Promise<void> {
		if (!this.myTurn || !this.game.awaitingPeek) return;
		await this.#send('peek');
	}

	/** Стан черги для `turnLimit`: одне джерело і для кнопки, і для застосування. */
	get #turnState(): TurnState {
		return {
			actorId: this.actor?.id,
			playerIds: this.players.map((player) => player.uid),
			turnSince: this.turnSince,
			holdMs: this.turnHeldMs
		};
	}

	/** Коли чергу можна буде забрати — серверним часом; `null` — не можна. */
	get yieldReadyAt(): number | null {
		return yieldReadyAt(this.#me, this.#turnState);
	}

	/**
	 * Коли поточний хід дійде до межі — серверним часом; `null` — ходу немає.
	 *
	 * Це НЕ те саме, що `yieldReadyAt`, і різниця тут важлива. Той відповідає на
	 * «чи маю я право забрати цю чергу» й повертає `null` на власному ході — бо
	 * свою чергу віддати не можна. Цей відповідає на «скільки лишилося ходові» й
	 * не питає, чий він: смуга часу мусить іти в обох, інакше вона зникає й
	 * зʼявляється на кожному ході, зсуваючи дошку.
	 *
	 * Межа лишається в `turnLimit.ts`: екран отримує готову позначку часу й не
	 * тримає власної копії `TURN_LIMIT_MS`.
	 */
	get turnEndsAt(): number | null {
		if (this.turnSince === null || this.over || this.status !== 'playing') return null;
		return this.turnSince + TURN_LIMIT_MS + this.turnHeldMs;
	}

	/** Скільки часу дано одному ходові — знаменник смуги на екрані. */
	get turnLimitMs(): number {
		return TURN_LIMIT_MS;
	}

	/** Чи вже можна забрати чергу, якщо на годиннику `now`. */
	canYieldAt(now: number): boolean {
		const ready = this.yieldReadyAt;
		return ready !== null && now >= ready;
	}

	/**
	 * Забрати чергу в того, хто зник.
	 *
	 * **Це ХІД, а не місцева дія, і саме тому воно працює.** Присутність гасне сама
	 * (`onDisconnect`), але вона не лежить у журналі — отже, не має права впливати
	 * на стан партії, інакше дошки розійшлися б залежно від того, чий сокет
	 * обірвався першим. «Суперник відпав» не змінює нічого сам: він лише вмикає
	 * кнопку. Умови законності — у `turnLimit.ts`.
	 */
	async yieldTurn(now: number): Promise<void> {
		if (!this.canYieldAt(now)) return;
		await this.#send('yield');
	}

	/**
	 * Завершити партію, з якої суперник не вернувся.
	 *
	 * Умова та сама, що й у «забрати хід», і це не випадковість: обидві дії
	 * означають «я маю право діяти замість того, хто стоїть». Тому кнопки
	 * зʼявляються разом — людина вибирає, грати далі самій чи закінчити, а не
	 * отримує одну можливість і чекає на другу.
	 *
	 * **Рахунок при цьому НЕ вигадується.** Пари, зібрані до зникнення, лишаються
	 * як є; той, хто пішов, не отримує ні перемоги, ні поразки за неявку. Екран
	 * підсумку окремим рядком каже, що партію завершили не догравши, — бо
	 * «перемога 4:2» над відсутнім без цього рядка була б неправдою про те, як
	 * вона здобута.
	 */
	async endMatch(now: number): Promise<void> {
		if (!this.canYieldAt(now)) return;
		await this.#send('end');
	}

	/** Записати паузу в журнал для поточної черги (`round` = `turnSeq`), щоб час ходу не спливав. */
	async holdTurn(round: number, ms: number): Promise<void> {
		if (this.status !== 'playing' || this.over) return;
		if (round !== this.turnSeq || ms <= this.turnHeldMs) return;
		if (!this.players.some((player) => player.uid === this.#me) || this.left.includes(this.#me))
			return;
		await this.#send('hold', { round, ms: Math.min(Math.round(ms), 86_400_000) });
	}

	/** Продовжити гру без зниклого гравця (через 10 с паузи): виключити з черги. */
	dropPlayer(uid: string, now: number): Promise<void> {
		return this.#sendAway('drop', uid, now);
	}

	/** Завершити партію з вікна очікування після 10 с, якщо суперник не повернувся. */
	endAwayMatch(uid: string, now: number): Promise<void> {
		return this.#sendAway('end', uid, now);
	}

	async #sendAway(type: 'drop' | 'end', uid: string, now: number): Promise<void> {
		if (this.over || this.status !== 'playing' || this.actor?.id !== uid || uid === this.#me)
			return;
		if (this.left.includes(uid) || this.turnSince === null || now < this.turnSince + AWAY_WAIT_MS)
			return;
		await this.#send(type, { uid });
	}

	/**
	 * ПІДХОПИТИ ВЕДЕННЯ, коли господаря немає (`controllers/takeLead.ts`): у «Знайди
	 * пару» це реванш, закриття й решта дій господаря. Саму партію господар не веде
	 * — черга йде журналом, — тож перепрогону тут змінювати нічого.
	 */
	async takeLead(): Promise<boolean> {
		if (this.hostUid === this.#me) return true;
		const seqs = (this.#last?.moves ?? []).map((move) => move.seq);
		// Журнал без дірок: кожна спроба — на той самий перший вільний номер.
		return takeLead(this.#transport, this.#me, this.hostUid, seqs, true);
	}

	async #send(type: string, payload?: Record<string, number | string>): Promise<void> {
		/*
		 * Поля `payload` НЕМАЄ, коли даних немає, — а не `undefined`.
		 *
		 * Це не охайність: `set()` у Firebase на `undefined` усередині обʼєкта кидає
		 * помилку. Хід `peek` даних не несе, тож він не записувався НІКОЛИ — дошка
		 * назавжди лишалася з двома відкритими картками. Підставний транспорт
		 * `undefined` приймав, тож тести цього не бачили; тепер не приймає й він.
		 */
		const move: Move = payload
			? { seq: this.applied + 1, by: this.#me, type, payload }
			: { seq: this.applied + 1, by: this.#me, type };
		// `false` означає, що цей номер уже зайняли. Хід зникає, і це правильно:
		// журнал — правда, а не наш намір. Але не мовчки: «натиснув — і нічого» в
		// звіті мусить мати відповідь (аудит 2026-09-24).
		if (!(await this.#transport.append(move))) {
			this.refused += 1;
			logService.info('network', 'pairs move refused', {
				code: this.#transport.code,
				seq: move.seq,
				type
			});
		}
	}

	#apply(snapshot: RoomSnapshot): void {
		// Спільні поля кімнати — одним розкладом на обидві гри (`utils/roomEnvelope.ts`).
		Object.assign(this, envelopeOf(snapshot));

		/*
		 * Опис партії — рядок, і порівнюється він цілком.
		 *
		 * Зерно, розмір колоди й СКЛАД ГРАВЦІВ разом задають роздачу. Змінилося
		 * будь-що з них — дошку треба роздати заново й прокрутити журнал спочатку.
		 * Саме це й робить пізнього учасника рівним усім: він не отримує стану, він
		 * відтворює його. Склад тут — заморожений на старті: вихід гравця посеред
		 * партії його вже не змінює.
		 */
		this.seed = snapshot.info.seed;
		const deal = dealKey(snapshot, this.players);

		const change =
			deal === this.#dealt
				? findRewritten(snapshot.moves, this.applied, this.#appliedSigs, this.#appliedAt)
				: null;
		// Спільний початок журналу ця дошка вже показала — див. `#shown`.
		const kept = change?.kept ?? 0;
		if (deal !== this.#dealt) {
			this.#deal(snapshot);
		} else if (change?.kind === 'moves') {
			// Застосоване переписано (відлуння, яке база відкинула) — роздаємо заново.
			// У журнал: так видно, що «дошка сіпнулась» — це відкат, а не збій.
			const code = this.#transport.code;
			logService.info('network', 'pairs board re-dealt', { code, applied: this.applied });
			this.#deal(snapshot);
			this.#shown = kept;
		} else if (change?.kind === 'time') {
			// Сервер уточнив час — законність черги й стояння рахується від нього, тож
			// прокручуємо заново. Мовчки: це звичайна дорога кожного власного ходу.
			this.#deal(snapshot);
			this.#shown = kept;
		}

		this.#last = snapshot;
		const head = snapshot.moves[snapshot.moves.length - 1]?.seq;

		/*
		 * У ЛОБІ ходів гри немає: журнал там приймає лише `lead` (A2), а старт стирає його
		 * тим самим записом. Застосований `lead` із лобі робив би стерте на старті схожим
		 * на відкат — і в журналі зʼявлявся «pairs board re-dealt» без жодного відкату.
		 */
		const moves = snapshot.info.status === 'lobby' ? [] : snapshot.moves;
		for (const move of moves) {
			if (move.seq <= this.applied) continue;
			// Пропуск у нумерації означає, що хід ще не приїхав. Чекаємо: застосувати
			// наступний означало б зіграти партію в іншому порядку, ніж сусід.
			if (move.seq !== this.applied + 1) break;
			// Пара мусить побути на екрані — див. `#shownAt`. Разом із перегортанням
			// чекають і всі наступні ходи: інакше картка наступного гравця
			// зʼявилася б раніше, ніж я побачив попередню пару.
			if (move.type === 'peek' && this.#holdPeek(move.seq === head && move.seq > this.#shown))
				break;
			const changed = this.#play(move);
			if (changed)
				skipLeftTurns(
					this.left,
					this.players.length,
					() => this.game.current?.id,
					() => this.game.passTurn()
				);
			this.applied = move.seq;
			this.#appliedSigs[move.seq - 1] = moveSignature(move);
			this.#appliedAt[move.seq - 1] = move.at;
			/*
			 * Відлік черги зсуває лише хід, який СПРАВДІ щось змінив.
			 *
			 * Це не оптимізація, а закриття дірки. Номер у журналі займає будь-який
			 * учасник, включно з глядачем: правило бази дозволяє створити хід,
			 * підписаний своїм uid, а законність його вже перевіряють правила гри. Якби
			 * відлік зсував кожен доданий хід, глядач міг би дописувати сміття раз на
			 * хвилину — і суперник, чий партнер зник, не забрав би чергу НІКОЛИ.
			 */
			if (changed && move.at !== undefined) {
				this.turnSince = move.at;
				this.turnSeq = move.seq;
				this.turnHeldMs = 0;
			}
			/*
			 * Мить, коли пара стала видною ТУТ. Не «коли її відкрили» — саме коли
			 * намалювали в цього гравця: від неї й міряється витримка, і саме тому
			 * затримка мережі більше не вкорочує показ.
			 */
			if (changed) this.#shownAt = this.game.awaitingPeek ? this.#clock.now() : null;
		}
	}

	/** Чи тримати перегортання ще. `true` — не застосовуємо, спробуємо пізніше. */
	#holdPeek(atHead: boolean): boolean {
		if (!atHead || this.#shownAt === null) return false;
		const left = PEEK_MS - (this.#clock.now() - this.#shownAt);
		if (left <= 0) return false;

		this.#retry?.();
		this.#retry = this.#clock.after(left, () => {
			this.#retry = null;
			if (this.#last) this.#apply(this.#last);
		});
		return true;
	}

	#deal(snapshot: RoomSnapshot): void {
		const players = memoryPlayersOf(this.players, this.#me);
		const layout = roomLayoutOf(snapshot.info.config);
		this.game.start({
			seed: snapshot.info.seed,
			pairs: layout.pairs,
			cols: layout.cols,
			players: players.length > 0 ? players : undefined
		});
		this.applied = 0;
		this.#appliedSigs = [];
		this.#appliedAt = [];
		this.#shownAt = null;
		this.#shown = 0;
		this.#retry?.();
		this.#retry = null;
		this.endedBy = null;
		this.left = [];
		this.turnSince = snapshot.info.startedAt ?? null;
		this.turnSeq = 0;
		this.turnHeldMs = 0;
		this.#dealt = dealKey(snapshot, this.players);
	}

	/**
	 * Застосувати один хід. Тут — і тільки тут — міняється дошка.
	 *
	 * Повертає `true`, якщо хід справді щось змінив. За цим — і лише за цим —
	 * зсувається відлік черги: інакше сміттєвий хід від будь-кого в кімнаті
	 * подовжував би очікування (див. `#apply`).
	 */
	#play(move: Move): boolean {
		/*
		 * ЗАВЕРШЕНА ПАРТІЯ НЕ ПРИЙМАЄ НІЧОГО — і перевірка мусить бути тут.
		 *
		 * Екран після завершення кнопок не малює, але дописати хід у журнал можна
		 * руками, а `game.gameOver` при завершенні через стояння лишається `false`:
		 * дошка ж не догра́на. Тобто без цього рядка `flip` від того, чия черга
		 * була, змінював би дошку в партії, якої вже немає, — і змінював би її в
		 * усіх однаково, бо журнал у всіх той самий.
		 *
		 * Заразом це відкидає й другий `end`: партію завершують один раз.
		 */
		if (this.endedBy !== null) return false;

		// `yield` — єдиний хід, який робить НЕ той, чия черга, тож він стоїть вище
		// загальної перевірки. Умови законності — у `turnLimit.ts`, і вони спираються
		// лише на журнал, тож рішення в усіх учасників збігається.
		if (move.type === 'yield') {
			if (!isStallActionLegal(move, this.#turnState)) return false;
			this.game.passTurn();
			return true;
		}

		/*
		 * `end` — теж не від того, чия черга, і теж перевіряється журналом.
		 *
		 * Стоїть вище загальної перевірки з тієї самої причини, що й `yield`. А
		 * порядок між ними значення не має: два різні типи ходу.
		 */
		if (move.type === 'hold') {
			const nextHold = applyHoldMove(move, this.players, this.left, this.turnSeq, this.turnHeldMs);
			if (nextHold !== null) this.turnHeldMs = nextHold;
			return false;
		}
		if (move.type === 'drop') {
			const target = dropTarget(move, this.#turnState, this.left);
			if (target === null) return false;
			this.left = [...this.left, target];
			return true;
		}
		if (move.type === 'end') {
			if (!isEndMoveLegal(move, this.#turnState)) return false;
			this.endedBy = move.by;
			return true;
		}

		/*
		 * `leave` — гравець партії пішов НАЗОВСІМ (`net/leave.ts`):
		 * тим самим записом, що прибирає його рядок складу. Не від гравця партії чи
		 * вдруге — нічого не означає. Його черга йде далі одразу, наступні
		 * пропускаються (`#skipLeft`).
		 */
		if (move.type === 'leave') {
			const inParty = this.players.some((player) => player.uid === move.by);
			if (!inParty || this.left.includes(move.by)) return false;
			this.left = [...this.left, move.by];
			return true;
		}

		// Хід не від того, чия черга, не означає нічого — однаково в усіх.
		if (move.by !== this.game.current?.id) return false;

		/*
		 * Відкриття, коли дошка чекає на перегортання, не означає нічого — і це не
		 * дублювання перевірки з `flip()`.
		 *
		 * Там вона береже мережу, тут — партію: `game.flip()` усередині сам гортає
		 * невдалу пару (швидкий шлях соло), а разом із нею передає хід — і картка
		 * дісталася б уже СУПЕРНИКОВІ. Дописати такий хід у журнал може будь-хто
		 * напряму, тож відкидати його мусять усі однаково.
		 */
		if (move.type === 'flip' && this.game.awaitingPeek) return false;

		if (move.type === 'flip' && typeof move.payload?.index === 'number') {
			return this.game.flip(move.payload.index);
		}
		if (move.type === 'peek') {
			if (!this.game.awaitingPeek) return false;
			this.game.resolvePeek();
			return true;
		}
		// Невідомий тип ходу — від новішої збірки або від чужих рук. Нічого не
		// означає, і відлік черги не зсуває.
		return false;
	}
}
