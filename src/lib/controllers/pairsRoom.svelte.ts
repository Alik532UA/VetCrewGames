import { playerData } from '#lib/services/playerData.svelte.ts';
import { PAIRS_DRAW_POINTS, PAIRS_WIN_POINTS } from '#lib/config/scoring.ts';
import { isCompactScreen, roomLayoutFor } from '#lib/config/memory-game.ts';
import { PAIRS_RULES_VERSION } from '#lib/config/roomRules.ts';
import { PairsMatch, PEEK_MS } from './pairsMatch.svelte';
import { PAIRS_PLAYERS, newPairsRoom } from './newRoom';
import type { Member } from '#lib/net/roomTypes.ts';
import type { RoomGame } from './roomGame';
import { awayStamps, settledPresence } from '#lib/utils/awayWait.ts';
import { PairsHold, pairsWaitView, type PairsWaitView } from '#lib/utils/pairsWait.ts';
import { toast } from './toast.svelte';

/**
 * «ЗНАЙДИ ПАРУ» ДЛЯ СЕСІЇ КІМНАТИ — рівно те, чим вона відрізняється від вікторини.
 *
 * Доти адаптер і реакції жили в маршруті, де їх не бере жоден тест (аудит
 * 2026-09-24). Тепер це модуль, і його перевіряє `pairsRoom.svelte.test.ts` на тій
 * самій кімнаті в памʼяті; сесію з цим адаптером і проводкою сторінки — останній
 * блок `roomSession.svelte.test.ts` (решта там — на мініатюрі гри).
 */

/** Годинник для ЦИФРИ відліку в лобі: вона міняється раз на секунду. */
const CLOCK_MS = 1000;

/**
 * Годинник для СМУГИ часу ходу — те саме число, що у вікторині: на секунді смуга
 * рухалася б стрибками, на ста мілісекундах читається як час, що спливає.
 */
const TURN_CLOCK_MS = 100;

/** Скільки гравців у партії — з `newRoom.ts`, де його бачить і хаб без адаптера. */
export { PAIRS_PLAYERS };

/** Що адаптерові треба від підсвітки наведення (`HoverBeam`). */
export interface PairsBeam {
	listen(code: string): Promise<() => void>;
	clear(): void;
}

/**
 * Новачок у вже розпочату партію заходить ГЛЯДАЧЕМ: роздача залежить від складу,
 * і гравець, що зайшов за запрошенням посеред партії, перероздав би дошку всім —
 * зібрані пари зникали (аудит 2026-09-23).
 *
 * `random` — звідки зерно нової кімнати: випадковість живе на сторінці, а не в
 * контролері (`quizSeed.test.ts`). `layout` — розкладка для НОВОЇ кімнати; у
 * тесті — стала, на сторінці — від вікна того, хто створює.
 */
export function pairsGame(
	beam: PairsBeam,
	random: () => number,
	layout: () => { pairs: number; cols: number } = () => roomLayoutFor(isCompactScreen())
): RoomGame<PairsMatch> {
	return {
		gameId: 'pairs',
		rulesVersion: PAIRS_RULES_VERSION,
		minPlayers: PAIRS_PLAYERS,
		lateRole: 'spectator',
		autoStartReady: (players) => players === PAIRS_PLAYERS,
		newRoom: () => newPairsRoom(random, layout),
		createMatch: (me, transport) => new PairsMatch(me, transport),
		compact: isCompactScreen,
		/*
		 * ОДНА СІТКА НА ВСІХ, І МІРИЛО — НАЙМЕНШИЙ ЕКРАН (рішення автора 2026-09-26):
		 * є серед присутніх хоч один телефон — розкладка телефонна для всіх. Доти
		 * сітку раз вибирав екран того, хто створив кімнату, і гість із телефона
		 * діставав сім колонок карток по 50px. Глядачі рахуються теж: вони так само
		 * дивляться на дошку. Присутності ще немає — рахуються всі учасники.
		 */
		startConfig: (members, online) => {
			const here = online.length > 0 ? members.filter((m) => online.includes(m.uid)) : members;
			const { pairs, cols } = roomLayoutFor(here.some((member) => member.compact === true));
			return { pairs, cols };
		},
		listen: async (code) => [await beam.listen(code)],
		award: (match) => {
			if (match.iAmSpectator) return;
			if (match.iWon) playerData.awardOnline(PAIRS_WIN_POINTS);
			else if (match.drawn) playerData.awardOnline(PAIRS_DRAW_POINTS);
		},
		clockEvery: (match) =>
			match.turnEndsAt !== null ? TURN_CLOCK_MS : match.countdownAt !== null ? CLOCK_MS : null
	};
}

/** Що реакціям треба від сесії: матч, годинник і поточний гравець. */
export interface PairsHost {
	readonly match: PairsMatch | null;
	readonly me?: string;
	readonly clock?: number;
}

/**
 * РЕАКЦІЇ, ЩО НАЛЕЖАТЬ САМЕ «ЗНАЙДИ ПАРУ». Кличе сторінка під час ініціалізації,
 * тож ефекти гаснуть разом із нею — той самий взірець, що `roomPolicies`.
 */
export function attachPairsPolicies(host: PairsHost, beam: PairsBeam): void {
	/*
	 * Пауза після невдалої пари — і тільки на пристрої того, чия черга. `$effect`, а
	 * не таймер у кліку: перегорнути треба й тоді, коли дошка чекає після
	 * перезавантаження посеред чужого ходу.
	 */
	$effect(() => {
		const match = host.match;
		if (!match?.game.awaitingPeek || !match.myTurn) return;
		const timer = setTimeout(() => void match.resolve(), PEEK_MS);
		return () => clearTimeout(timer);
	});

	/*
	 * НАВЕДЕННЯ ТРАНСЛЮЄТЬСЯ ЛИШЕ В СВОЮ ЧЕРГУ — вибір автора: «він зараз тицьне ось
	 * у цю». Умова тут, а не в контролері підсвітки: «чия черга» — правило гри.
	 */
	$effect(() => {
		if (host.match?.myTurn === false) beam.clear();
	});
}

/**
 * Стан очікування зниклого гравця й облік паузи `hold` для «Знайди пару»,
 * аналогічний до `QuizRoomState`.
 */
export class PairsRoomState {
	awaySince = $state<Record<string, number>>({});
	settled = $state<string[]>([]);
	#reported: string[] = [];
	#hold = new PairsHold();
	#waitingActor: Member | null = null;
	#host: PairsHost | null = null;
	readonly game: RoomGame<PairsMatch>;

	constructor(
		beam: PairsBeam,
		random: () => number,
		layout: () => { pairs: number; cols: number } = () => roomLayoutFor(isCompactScreen())
	) {
		const base = pairsGame(beam, random, layout);
		this.game = {
			...base,
			createMatch: (me, transport) => {
				this.awaySince = {};
				this.settled = [];
				this.#reported = [];
				this.#hold.reset();
				this.#waitingActor = null;
				return base.createMatch(me, transport);
			},
			onPresence: (match, uids, now) => {
				this.#reported = [...uids];
				this.awaySince = awayStamps(match.players, uids, this.awaySince, now);
				this.settled = settledPresence(uids, this.awaySince, now);
			}
		};
	}

	get wait(): PairsWaitView {
		const host = this.#host;
		return pairsWaitView(
			host?.match ?? null,
			this.settled,
			this.awaySince,
			host?.clock ?? 0,
			host?.me ?? ''
		);
	}

	heldNow(now: number, turnSeq: number): number | null {
		return this.#hold.heldNow(now, turnSeq);
	}

	attach(host: PairsHost, beam: PairsBeam): void {
		this.#host = host;
		attachPairsPolicies(host, beam);

		$effect(() => {
			const match = host.match;
			if (!match) return;
			const next = settledPresence(this.#reported, this.awaySince, host.clock ?? 0);
			if (next.join() !== this.settled.join()) this.settled = next;
		});

		$effect(() => {
			const match = host.match;
			if (!match) {
				this.#hold.reset();
				this.#waitingActor = null;
				return;
			}
			const now = host.clock ?? 0;
			const wait = this.wait;
			if (wait.waiting && wait.awayActor) {
				this.#waitingActor = wait.awayActor;
			} else if (this.#waitingActor) {
				const returned = this.#waitingActor;
				this.#waitingActor = null;
				if (
					!match.over &&
					match.status === 'playing' &&
					!match.left.includes(returned.uid) &&
					this.settled.includes(returned.uid)
				) {
					toast.success('pairs.playerReturned', 4000, undefined, { name: returned.name });
				}
			}
			const released = this.#hold.follow(now, wait.waiting, match.turnSeq, match.turnHeldMs);
			if (released) void match.holdTurn(released.round, released.ms);
		});
	}
}
