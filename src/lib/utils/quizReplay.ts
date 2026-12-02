import type { Move, RoomSnapshot } from '#lib/net/roomTypes.ts';
import { PAUSE_COOLDOWN_MS, RESUME_BONUS_MS } from '#lib/config/quizOnline.ts';

/** Відповідь одного гравця на один раунд. */
export interface QuizAnswer {
	/** Серверний час ходу. */
	at: number;
	/** Частка правильного: 1 — усе, 0 — нічого. */
	correct: number;
	/**
	 * Скільки з часу до цієї відповіді раунд ПРОСТОЯВ для самого гравця — паузи й
	 * «Чекаємо», — мс. У швидкість не рахується (`quizScore.ts`). Немає — 0.
	 */
	held?: number;
}

/** Усе, що перепрогін журналу дає партії. */
export interface QuizLog {
	/** Коли почався кожен раунд — серверним часом. */
	startedAt: Record<number, number>;
	answers: Record<number, Record<string, QuizAnswer>>;
	/** Голоси «грати далі» за раундами. */
	goOn: Record<number, string[]>;
	/**
	 * Голоси НЕ ЧЕКАТИ тих, хто ще думає, за раундами (`idleWait.ts`): лише від того, хто
	 * вже відповів, і лише після прихованої межі.
	 */
	noWait: Record<number, string[]>;
	/** Скільки стояв кожен раунд — найбільше з того, що записали гравці. */
	held: Record<number, number>;
	/**
	 * Скільки пільги кожен витратив У КОЖНОМУ раунді — найбільше записане. На цьому
	 * числі наступний запис нарощує своє (`QuizMatch.setHold`).
	 */
	spentByRound: Record<number, Record<string, number>>;
	/** Скільки пільги витратив кожен за партію: сума за раундами. */
	graceSpent: Record<string, number>;
	/** Хто поставив паузу в кожному раунді. */
	pausedBy: Record<number, string>;
	/** Коли поставив — серверним часом. */
	pausedAt: Record<number, number>;
	/** Коли гравець останній раз ЗНІМАВ паузу — для витримки. */
	pauseUsedAt: Record<string, number>;
	/**
	 * ХТО ВЕДЕ ПАРТІЮ ЗАРАЗ — чиї `round` рахуються.
	 *
	 * Спершу це господар кімнати. Хід `lead` передає роль авторові ходу — а
	 * законним цей хід робить ПРАВИЛО БАЗИ: воно пускає його лише разом зі зміною
	 * `info/hostUid` на автора й лише тоді, коли попереднього господаря немає в
	 * присутності (див. `database.rules.json`, `moves/$seq`).
	 */
	leader: string;
}

/** Журнал, якого ще немає: до першого знімка. */
export const EMPTY_QUIZ_LOG: QuizLog = {
	startedAt: {},
	answers: {},
	goOn: {},
	noWait: {},
	held: {},
	spentByRound: {},
	graceSpent: {},
	pausedBy: {},
	pausedAt: {},
	pauseUsedAt: {},
	leader: ''
};

/** Що перепрогону потрібно знати, крім самого журналу. */
export interface ReplayOptions {
	/**
	 * Скільки триває раунд, мс. `undefined` — невідомо (тоді межа часу для
	 * відповідей не перевіряється); `NO_LIMIT` — раунд без межі.
	 */
	limitOf?: (round: number) => number | undefined;
	/**
	 * Коли вже можна не чекати тих, хто думає, мс від старту раунду: ПОДВІЙНА межа рахунку
	 * (`idlePatienceOf`, правила версії 10). `undefined` — невідомо, і голоси `nowait` не
	 * рахуються зовсім.
	 */
	patienceOf?: (round: number) => number | undefined;
}

/**
 * Скільки відповідь може ЗАПІЗНИТИСЯ за межу раунду й усе ще зарахуватися.
 *
 * `at` ставить сервер у мить, коли запис ДОЇХАВ, а не коли людина натиснула.
 * Автопідтвердження спрацьовує за 300 мс до межі (`QuizBoard`), і на поганому
 * звʼязку воно доїжджає вже після неї — такий хід чесний. Три секунди покривають
 * це з запасом; а те, що приходить пізніше, — хід, записаний без звʼязку й
 * дописаний, коли звʼязок повернувся, тобто відповідь на питання, яке вже
 * розібрали на таблі.
 */
export const LATE_ANSWER_GRACE_MS = 3000;

/**
 * СКІЛЬКИ РІЗНИХ ПАУЗ ОДИН АВТОР МОЖЕ ЗАПИСАТИ В ОДНОМУ РАУНДІ.
 *
 * Паузу тепер пише кожен гравець (див. другий прохід у `replayQuizLog`), і без
 * межі це було б право будь-кого розтягувати раунд без кінця: кожен запис
 * відсуває дедлайн, а межа «не довше, ніж раунд уже триває» росте разом із
 * часом. Чотири чекання в одному раунді — це вже не обрив, а зламаний звʼязок.
 */
export const HELD_PER_ROUND = 4;

/**
 * ПЕРЕПРОГІН ЖУРНАЛУ ВІКТОРИНИ: стан партії як чиста функція від ходів.
 *
 * ## Навіщо окремий модуль
 *
 * Контролер стоїть на межі розміру (300 рядків), а це не його робота: тут немає
 * ні мережі, ні реактивності — лише згортка ходів у числа. Заразом правила
 * зарахування стають перевірними без транспорту зовсім.
 *
 * ## Журнал перечитується З НУЛЯ
 *
 * Рахунок — сума незалежних доданків, тож пропуск у нумерації (хід ще не приїхав)
 * нічого не ламає: він додасться, коли приїде. І відлуння запису, яке база
 * відкинула, теж нічого не ламає: наступний знімок перечитується цілком.
 *
 * ## Що тут перевіряється, а що правило бази
 *
 * База стежить за підписом (`by == auth.uid`), членством, формою й часом. Вона НЕ
 * знає, хто веде партію, хто ставив паузу і чи раунд уже скінчився, — тому
 * «оголосив раунд не ведучий», «пауза від глядача», «друга пауза поверх першої»,
 * «пауза посеред витримки» й «відповідь на розібране питання» відкидає перепрогін.
 * Такий хід у журналі лежить, але нічого не означає — і однаково в усіх.
 */
export function replayQuizLog(snapshot: RoomSnapshot, options: ReplayOptions = {}): QuizLog {
	/*
	 * ХТО ГРАЄ — склад старту й гравці кімнати. Склад — бо хто вийшов, той партію
	 * грав: доти його відповіді зникали разом із рядком, і табло дограної партії
	 * мінялося, коли люди виходили з підсумку (аудит 2026-09-25). Гравці кімнати —
	 * бо новачок посеред партії у вікторині грає з поточного раунду.
	 */
	const players = new Set([
		...(snapshot.info.roster ?? []).map((entry) => entry.uid),
		...snapshot.members.filter((member) => member.role === 'player').map((member) => member.uid)
	]);

	/*
	 * ПЕРШИЙ ВЕДУЧИЙ — той, у кого роль забрав ПЕРШИЙ хід `lead`, а не нинішній
	 * `info.hostUid`. Після передачі `info` називає вже нового господаря, і за ним
	 * раунди, оголошені до передачі, перестали б рахуватися — тобто минуле
	 * змінилося б заднім числом.
	 */
	const createdAt =
		typeof snapshot.info.createdAt === 'number' ? snapshot.info.createdAt : undefined;
	/*
	 * ПОРЯДОК — ЗА СЕРВЕРНИМ ЧАСОМ, А НЕ ЗА НОМЕРОМ (аудит 2026-09-26). Номер у
	 * вікторині береться першою діркою журналу (`utils/journalSeq.ts`), тож хід,
	 * записаний пізніше, буває під МЕНШИМ номером. `resume` у дірці нижче за свою
	 * `pause` доти оброблявся першим і не знімав нічого — партія стояла на паузі
	 * назавжди; `lead` у дірці нижче за останній раунд старого ведучого робив той
	 * раунд «оголошеним не ведучим». Час ставить сервер, тож порядок за ним — той
	 * самий на кожному пристрої; однакова мілісекунда — за номером.
	 *
	 * Хід без часу не рахується зовсім: без часу очки порахувати нічим, а вигадати
	 * їх — це те саме, що дати клієнту право назвати свою швидкість.
	 */
	const ordered = snapshot.moves
		.filter((move) => Number.isFinite(Number(move.at)))
		.sort((a, b) => Number(a.at) - Number(b.at) || a.seq - b.seq);
	const firstLead = ordered.find(
		(move) =>
			move.type === 'lead' &&
			typeof move.payload?.from === 'string' &&
			(createdAt === undefined || Number(move.at) >= createdAt)
	);
	let leader = firstLead ? String(firstLead.payload?.from) : snapshot.info.hostUid;

	const startedAt: Record<number, number> = {};
	const goOn: Record<number, string[]> = {};
	const pausedBy: Record<number, string> = {};
	const pausedAt: Record<number, number> = {};
	const pauseUsedAt: Record<string, number> = {};
	/** Хто в якому раунді ставив паузу: для нього чекання — теж закрита дошка (`heldFor`). */
	const pausers: Record<number, Set<string>> = {};
	const answered: Array<{ round: number; by: string } & QuizAnswer> = [];
	const holds: Array<{ round: number; by: string; at: number; payload: Move['payload'] }> = [];
	const noWaitVotes: Array<{ round: number; by: string; at: number }> = [];

	for (const move of ordered) {
		const at = Number(move.at);
		// Хід, старший за саму кімнату, — з попередньої кімнати під тим самим кодом, а
		// не з цієї (аудит 2026-09-25): інакше чужий `lead` робив ведучим того, кого
		// тут немає. Правило бази такий журнал уже не пропускає; це — друга лінія.
		if (createdAt !== undefined && at < createdAt) continue;

		if (move.type === 'lead') {
			leader = move.by;
			continue;
		}

		const round = Number(move.payload?.round);
		if (!Number.isInteger(round) || round < 0) continue;

		if (move.type === 'round') {
			// Лише ведучий оголошує раунди: підписати хід чужим uid не можна, але
			// оголосити раунд від себе може будь-хто, і без цієї перевірки гість
			// перескочив би раунд.
			if (move.by !== leader) continue;
			// Перше оголошення виграє: повторне не мусить рухати дедлайн.
			if (startedAt[round] === undefined) startedAt[round] = at;
			continue;
		}

		if (move.type === 'pause') {
			/*
			 * ПАУЗУ СТАВИТЬ ГРАВЕЦЬ, ОДНУ ЗА РАЗ І НЕ ЧАСТІШЕ ЗА ВИТРИМКУ.
			 *
			 * Доти перевірок не було тут зовсім: друга пауза переписувала першу (тобто
			 * забирала в її автора право зняти), глядач міг спинити партію, у якій не
			 * грає, а хвилинна витримка трималася лише кнопкою — хід, дописаний руками,
			 * її оминав (аудит 2026-09-23).
			 */
			if (!players.has(move.by)) continue;
			if (pausedBy[round] !== undefined) continue;
			const used = pauseUsedAt[move.by];
			if (used !== undefined && at < used + PAUSE_COOLDOWN_MS) continue;
			pausedBy[round] = move.by;
			pausedAt[round] = at;
			(pausers[round] ??= new Set()).add(move.by);
			continue;
		}

		if (move.type === 'resume') {
			// Знімає лише той, хто ставив: інакше «продовжити» стало б чужим правом,
			// а для цього є голосування присутніх.
			if (pausedBy[round] !== move.by) continue;
			delete pausedBy[round];
			delete pausedAt[round];
			pauseUsedAt[move.by] = at;
			continue;
		}

		if (move.type === 'held') {
			// Пише кожен ГРАВЕЦЬ, зараховує другий прохід (нижче). Глядач — ні: він
			// партію не грає, і раунд для нього не стоїть.
			if (players.has(move.by)) holds.push({ round, by: move.by, at, payload: move.payload });
			continue;
		}

		if (move.type === 'goon') {
			// Голосують ГРАВЦІ. ОДИН ГРАВЕЦЬ — ОДИН ГОЛОС у раунді: повторний нічого
			// не додає, інакше повторне натискання саме собою давало б «більшість».
			if (!players.has(move.by)) continue;
			const forRound = (goOn[round] ??= []);
			if (!forRound.includes(move.by)) forRound.push(move.by);
			continue;
		}

		if (move.type === 'nowait') {
			// Перевіряє другий прохід: чи автор уже відповів і чи минула межа — обидва
			// факти залежать від ходів, що можуть лежати в журналі пізніше.
			if (players.has(move.by)) noWaitVotes.push({ round, by: move.by, at });
			continue;
		}

		if (move.type !== 'answer') continue;
		// Відповідають ГРАВЦІ: глядач партію не грає, і його відповідь доти давала йому
		// очки, а на кінці — бали за вікторину, у якій він лише дивився (аудит 2026-09-24).
		if (!players.has(move.by)) continue;
		const correct = Number(move.payload?.correct);
		if (!Number.isFinite(correct)) continue;
		answered.push({ round, by: move.by, at, correct });
	}

	const { held, spentByRound, graceSpent, timeline } = countHolds(holds, startedAt);

	/*
	 * ВІДПОВІДІ — ДРУГИМ ПРОХОДОМ, бо межа раунду залежить від ПОЧАТКУ наступного,
	 * а він може лежати в журналі й пізніше за відповідь.
	 *
	 * Зараховується лише відповідь, що лягла В РАУНД: не раніше його початку, не
	 * пізніше початку наступного, а для раунду з межею — не пізніше межі з
	 * паузами й запасом на доїзд. Доти рахувалося все: хід, записаний без звʼязку
	 * й дописаний хвилиною пізніше, діставав мінімальні 50 очок і переписував
	 * табло вже розібраного раунду (аудит 2026-09-23).
	 */
	const answers: Record<number, Record<string, QuizAnswer>> = {};
	for (const entry of answered) {
		const start = startedAt[entry.round];
		if (start === undefined || entry.at < start) continue;
		// Строго ПІЗНІШЕ: відповідь, що доїхала в ту саму мілісекунду, що й оголошення
		// наступного раунду, чесна — вона їхала, поки раунд ще йшов.
		const next = startedAt[entry.round + 1];
		if (next !== undefined && entry.at > next) continue;
		const limit = options.limitOf?.(entry.round);
		if (
			limit !== undefined &&
			Number.isFinite(limit) &&
			entry.at > start + limit + (held[entry.round] ?? 0) + LATE_ANSWER_GRACE_MS
		) {
			continue;
		}
		const forRound = (answers[entry.round] ??= {});
		// ОДИН РАУНД — ОДНА ВІДПОВІДЬ. Повторна нічого не додає: інакше повтор
		// надсилання давав би подвійні очки.
		if (forRound[entry.by] === undefined) {
			const paused = pausers[entry.round]?.has(entry.by) ?? false;
			const stood = heldFor(timeline[entry.round], entry.by, entry.at, paused);
			// Поле — лише коли є що віднімати: відповідь без очікування лишається тією самою.
			forRound[entry.by] =
				stood > 0
					? { at: entry.at, correct: entry.correct, held: stood }
					: { at: entry.at, correct: entry.correct };
		}
	}

	/*
	 * «НЕ ЧЕКАТИ ТОГО, ХТО ДУМАЄ» — третім проходом, бо голос чесний лише від того, хто
	 * вже відповів, і лише після межі терпіння (`patienceOf`). Хід, дописаний руками раніше, інакше
	 * забирав би в людини час на роздуми одразу після власної відповіді.
	 *
	 * Межу відсувають паузи й «Чекаємо», записані ДО голосу, — як і всі межі раунду, і
	 * так само, як вікно в `idleWait.ts`: під паузою дошка закрита, і думати нема коли.
	 * Пізніші не рахуються: інакше чекання після голосу скасовувало б уже чесний голос.
	 */
	const noWait: Record<number, string[]> = {};
	for (const vote of noWaitVotes) {
		const start = startedAt[vote.round];
		const patience = options.patienceOf?.(vote.round);
		if (start === undefined || patience === undefined) continue;
		if (vote.at < start + patience + heldUntil(timeline[vote.round], vote.at)) continue;
		const mine = answers[vote.round]?.[vote.by];
		if (mine === undefined || mine.at > vote.at) continue;
		const forRound = (noWait[vote.round] ??= []);
		if (!forRound.includes(vote.by)) forRound.push(vote.by);
	}

	return {
		startedAt,
		answers,
		goOn,
		noWait,
		held,
		spentByRound,
		graceSpent,
		pausedBy,
		pausedAt,
		pauseUsedAt,
		leader
	};
}

/**
 * ПАУЗА — ДРУГИМ ПРОХОДОМ і НАЙБІЛЬШИМ ЧИСЛОМ, а не сумою.
 *
 * Доти паузу писав лише ведучий, і саме тому вона губилася, коли зникав ВІН:
 * гості стояли, кожен відсував собі дедлайн на паузу й три секунди, а журнал не
 * отримував нічого — відповіді в той «зайвий» час перепрогін відкидав мовчки, а
 * табло раунду гості пропускали (аудит 2026-09-24). Тепер пише КОЖЕН гравець, у
 * кого чекання скінчилося, і пише СУКУПНЕ число за раунд — поверх того, що вже
 * в журналі. Одне чекання, записане трьома, — це три близькі числа, і правда —
 * найбільше з них: сума дала б потрійну паузу.
 *
 * Другим проходом — бо межа залежить від ПОЧАТКУ раунду, а хід, що заповнив
 * дірку в нумерації, може лежати в журналі раніше за оголошення раунду. І за
 * серверним часом, а не за номером: «перші записи автора» — це час.
 *
 * Межі — бо тепер це може кожен. Пауза не довша, ніж раунд існував у мить
 * запису (плюс надбавки на всі чекання, що могли в ньому бути), і не більше
 * `HELD_PER_ROUND` різних чисел від одного автора в раунді: інакше записи раз на
 * секунду тягнули б дедлайн за собою без кінця. Витрачена пільга — не більша за
 * зараховану паузу. Хід одного чекання з кількома зниклими несе ТЕ САМЕ число,
 * тож межу на кількість не зʼїдає.
 */
function countHolds(
	holds: ReadonlyArray<{ round: number; by: string; at: number; payload: Move['payload'] }>,
	startedAt: Readonly<Record<number, number>>
): Pick<QuizLog, 'held' | 'spentByRound' | 'graceSpent'> & {
	timeline: Record<number, HoldPoint[]>;
} {
	const held: Record<number, number> = {};
	const spentByRound: Record<number, Record<string, number>> = {};
	const totalsBy: Record<string, number[]> = {};
	const timeline: Record<number, HoldPoint[]> = {};

	for (const entry of [...holds].sort((a, b) => a.at - b.at)) {
		const start = startedAt[entry.round];
		const raw = Number(entry.payload?.ms);
		if (start === undefined || entry.at < start || !Number.isFinite(raw) || raw <= 0) continue;

		const mine = (totalsBy[`${entry.round}:${entry.by}`] ??= []);
		if (!mine.includes(raw)) {
			if (mine.length >= HELD_PER_ROUND) continue;
			mine.push(raw);
		}
		const ms = Math.min(raw, entry.at - start + RESUME_BONUS_MS * HELD_PER_ROUND);
		held[entry.round] = Math.max(held[entry.round] ?? 0, ms);

		const uid = entry.payload?.uid;
		const spent = Number(entry.payload?.spent);
		const charged = typeof uid === 'string' && Number.isFinite(spent) && spent > 0;
		if (charged) {
			const forRound = (spentByRound[entry.round] ??= {});
			forRound[uid] = Math.max(forRound[uid] ?? 0, Math.min(spent, ms));
		}
		(timeline[entry.round] ??= []).push({
			at: entry.at,
			by: entry.by,
			ms,
			uid: charged ? uid : undefined,
			spent: charged ? Math.min(spent, ms) : 0
		});
	}

	const graceSpent: Record<string, number> = {};
	for (const forRound of Object.values(spentByRound)) {
		for (const [uid, spent] of Object.entries(forRound)) {
			graceSpent[uid] = (graceSpent[uid] ?? 0) + spent;
		}
	}
	return { held, spentByRound, graceSpent, timeline };
}

/** Зарахований запис чекання: коли ліг, хто писав, скільки раунд простояв і кому це списано. */
interface HoldPoint {
	at: number;
	by: string;
	ms: number;
	uid: string | undefined;
	spent: number;
}

/** Наскільки чекання, записані до миті `at`, відсунули межі раунду (те саме число, що `held`). */
function heldUntil(points: readonly HoldPoint[] | undefined, at: number): number {
	let total = 0;
	for (const point of points ?? []) {
		if (point.at > at) break;
		total = Math.max(total, point.ms);
	}
	return total;
}

/**
 * СКІЛЬКИ РАУНД ПРОСТОЯВ ДЛЯ ГРАВЦЯ ДО ЙОГО ВІДПОВІДІ — те, що не рахується в швидкість
 * (прохання автора 2026-09-27: «віднімати паузи й „Чекаємо“ від часу відповіді, у всіх
 * режимах»).
 *
 * Доти швидкість міряли від початку раунду, і час під вікном «Чекаємо» чи «Пауза»
 * рахувався тому, хто відповідав після нього: на раунді в сім секунд двадцять секунд
 * очікування з другої секунди й відповідь за секунду після повернення давали 50 очок —
 * найменше з можливого, — хоч людина думала три секунди. Тепер береться те саме число,
 * на яке очікування відсунуло дедлайн (`held`), але лише записане ДО відповіді:
 * очікування, що почалося пізніше, її не стосується.
 *
 * БЕЗ ТРЬОХ СЕКУНД НА ПОВЕРНЕННЯ (`RESUME_BONUS_MS`). Їх дедлайн дає, щоб після вікна
 * встигнути зорієнтуватися, а не щоб відповідь у них коштувала як миттєва: з ними приклад
 * вище давав би 100 очок замість 79. Скільки очікувань було до відповіді, журнал знає —
 * кожен автор пише одне сукупне число на кожне відпущене чекання, тож різних чисел у
 * найповнішого автора стільки ж, скільки очікувань.
 *
 * ВИНЯТОК — ЧАС, КОЛИ ЧЕКАЛИ САМЕ НА НЬОГО. Вікно очікування бачать ті, хто чекає, а
 * зниклий — ні: його дошка відкрита, і думати він може весь цей час. Відняти йому його ж
 * очікування означало б нагородити за обрив звʼязку. Скільки чекали на кого, журнал уже
 * знає (`spent`). Автору паузи це не стосується: під паузою дошка закрита й у нього.
 */
function heldFor(
	points: readonly HoldPoint[] | undefined,
	by: string,
	answeredAt: number,
	paused: boolean
): number {
	let total = 0;
	let own = 0;
	const releases: Record<string, Set<number>> = {};
	for (const point of points ?? []) {
		if (point.at > answeredAt) break;
		total = Math.max(total, point.ms);
		if (point.uid === by) own = Math.max(own, point.spent);
		(releases[point.by] ??= new Set()).add(point.ms);
	}
	const holds = Math.max(0, ...Object.values(releases).map((values) => values.size));
	return Math.max(0, total - (paused ? 0 : own) - RESUME_BONUS_MS * holds);
}
