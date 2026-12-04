import { describe, expect, it, vi } from 'vitest';
import { LocalRoom } from '#lib/net/localRoom.ts';
import { rosterOf } from '#lib/utils/roster.ts';
import type { Member, Move, RoomInfo, RoomSnapshot, RoomTransport } from '#lib/net/roomTypes.ts';

/*
 * Налаштування підмінені, як і в решті тестів контролерів: справжній синглтон у
 * конструкторі питає `window.matchMedia`, якого в jsdom немає.
 */
const addScore = vi.fn();
vi.mock('#lib/services/settings.svelte.ts', () => ({ settings: { addScore } }));

const { PairsMatch, PEEK_MS } = await import('./pairsMatch.svelte');
const { AWAY_WAIT_MS, TURN_LIMIT_MS } = await import('./turnLimit');
const { logService } = await import('#lib/services/logService.svelte.ts');

/**
 * Спільна партія «Знайди пару» — на двох учасниках в одному процесі.
 *
 * Головне, що тут доводиться: **стан партії є чистою функцією від (зерно, склад,
 * журнал)**. Саме на цьому тримається рішення «авторитету немає ні в кого»: якщо
 * двоє з того самого журналу отримують ту саму дошку, сервер для узгодження не
 * потрібен. Перевіряється це не описом, а порівнянням двох дошок після кожного
 * ходу.
 *
 * Транспорт підставний (`LocalRoom`) — і це не спрощення. Із живою базою кожна
 * перевірка вимагала б мережі й ключів, і мережевий шар лишився б без тестів
 * узагалі: рівно так, як у MindStep, де про це сказано в комментарі до правил.
 */

const HOST = 'uid-host';
const GUEST = 'uid-guest';
const WATCHER = 'uid-watcher';

const info = (over: Partial<RoomInfo> = {}): RoomInfo => ({
	gameId: 'pairs',
	rulesVersion: 1,
	/*
	 * ЗЕРНО ВИБРАНЕ ТАК, ЩОБ ПЕРШИЙ ХІД БУВ У ГОСПОДАРЯ, і це не підгонка.
	 *
	 * Перший хід тепер виводиться із зерна (прохання автора: «перший ходить
	 * випадковий гравець»), а тести нижче — про ПЕРЕДАЧУ черги: промах передає,
	 * збіг лишає, позачерговий хід відкидають обидва. Мінливий перший хід зробив би
	 * кожен із них залежним від арифметики генератора — тобто зламався б не той
	 * інваріант, який вони стережуть.
	 *
	 * Саму випадковість перевіряє окремий пункт нижче, і саме він упаде, якщо вибір
	 * вернуть до сталого нуля.
	 */
	seed: 20260800,
	status: 'playing',
	hostUid: HOST,
	// Партія йде — склад заморожено: посеред партії хід пише лише він (правило бази).
	roster: rosterOf(members()),
	// Чотири пари — партія коротка, але всі переходи в ній є.
	config: { pairs: 4, cols: 4 },
	...over
});

const members = (): Member[] => [
	{ uid: HOST, name: 'Господар', role: 'player', order: 1 },
	{ uid: GUEST, name: 'Гість', role: 'player', order: 2 }
];

/** Кімната з двома гравцями й двома підключеними пристроями. */
/**
 * ПІДСТАВНИЙ ГОДИННИК ВИТРИМКИ ПОКАЗУ.
 *
 * Невдала пара тепер лишається на екрані свій час, і перегортання застосовується
 * лише після нього (`PEEK_MS`, `PairsMatch.#shownAt`). Справжній `setTimeout` у
 * перевірці означав би чекати справжню секунду на кожен промах; тут час рухає
 * `seen()`.
 *
 * `slow()` — те, що дає ЖИВИЙ годинник: витримка не проходить, поки її не
 * промотали. Так перевіряється саме те, чого просив автор: пара не зникає раніше
 * за свій час, хоч би як швидко тиснув суперник.
 */
function fakeClock() {
	let now = 0;
	const pending: Array<{ at: number; run: () => void }> = [];
	return {
		clock: {
			now: () => now,
			after(ms: number, run: () => void) {
				const task = { at: now + ms, run };
				pending.push(task);
				return () => {
					const index = pending.indexOf(task);
					if (index !== -1) pending.splice(index, 1);
				};
			}
		},
		/** Промотати час і виконати те, що дозріло. */
		tick(ms: number) {
			now += ms;
			for (const task of pending.filter((item) => item.at <= now)) {
				pending.splice(pending.indexOf(task), 1);
				task.run();
			}
		}
	};
}

function table(extra: Member[] = []) {
	const room = new LocalRoom(info(), [...members(), ...extra]);
	const paced = fakeClock();
	const host = new PairsMatch(HOST, room.transport(), paced.clock);
	const guest = new PairsMatch(GUEST, room.transport(), paced.clock);
	const stop = [host.listen(), guest.listen()];
	return {
		room,
		host,
		guest,
		/** Пара побула на екрані свій час — перегортання дозріло. */
		seen: () => paced.tick(PEEK_MS),
		tick: paced.tick,
		stop: () => stop.forEach((off) => off())
	};
}

/** Як виглядає дошка: цього досить, щоб два стани збіглися або ні. */
const board = (match: { game: { slots: unknown[]; currentPlayerIndex: number } }) =>
	JSON.stringify({
		slots: match.game.slots,
		turn: match.game.currentPlayerIndex
	});

type Slot = { card: { pairKey: string }; takenBy: string | null };
type Board = { game: { slots: Slot[] } };

/**
 * Індекси двох карток, що складають пару, — серед тих, що ЩЕ НА ДОШЦІ.
 *
 * `takenBy === null` тут не дрібниця: перша версія цієї помічної функції шукала
 * серед усіх карток і після кожної забраної пари повертала ту саму. Ходи йшли в
 * журнал, дошка не рухалася, і перевірка кінця партії падала — на помилці тесту,
 * а не гри.
 */
function findPair(match: Board): [number, number] {
	const slots = match.game.slots;
	for (let i = 0; i < slots.length; i++) {
		if (slots[i].takenBy !== null) continue;
		for (let j = i + 1; j < slots.length; j++) {
			if (slots[j].takenBy !== null) continue;
			if (slots[i].card.pairKey === slots[j].card.pairKey) return [i, j];
		}
	}
	throw new Error('пари немає — дошка не роздана');
}

/** Два індекси, що НЕ складають пари, — серед тих, що ще на дошці. */
function findMismatch(match: Board): [number, number] {
	const slots = match.game.slots;
	for (let i = 0; i < slots.length; i++) {
		if (slots[i].takenBy !== null) continue;
		for (let j = i + 1; j < slots.length; j++) {
			if (slots[j].takenBy !== null) continue;
			if (slots[i].card.pairKey !== slots[j].card.pairKey) return [i, j];
		}
	}
	throw new Error('усі картки однакові — дошка не роздана');
}

describe('партія роздається з кімнати', () => {
	it('перевірка жива: обидва бачать дошку, а не порожнє місце', () => {
		const { host, guest, stop } = table();
		expect(host.game.slots).toHaveLength(8);
		expect(guest.game.slots).toHaveLength(8);
		stop();
	});

	it('те саме зерно — та сама розкладка в обох', () => {
		const { host, guest, stop } = table();
		expect(board(guest)).toBe(board(host));
		stop();
	});

	it('перший хід той самий в обох, а не в того, хто натиснув', () => {
		const { host, guest, stop } = table();
		expect(host.actor?.id, 'на цьому зерні починає господар — див. коментар до зерна').toBe(HOST);
		expect(guest.actor?.id, 'клієнти розійшлися в тому, чия черга').toBe(host.actor?.id);
		expect(host.myTurn).toBe(true);
		expect(guest.myTurn).toBe(false);
		stop();
	});

	/**
	 * ПЕРШИЙ ХІД — ВІД ЗЕРНА, А НЕ ЗАВЖДИ ГОСПОДАР.
	 *
	 * Скарга автора: «перший ходить хост; очікуваний результат — перший ходить
	 * випадковий гравець». Доти в контролері стояв сталий нуль, а порядок гравців —
	 * за входом у кімнату.
	 *
	 * Два пункти в одному, і жоден не зайвий. Перший: вибір справді залежить від
	 * зерна — інакше «випадковість» була б словом у коментарі. Другий: на тому
	 * самому зерні він однаковий в обох — і це важливіше, бо саме тут ховається
	 * найгірший спосіб зробити це «правильно»: `Math.random()` дав би двом гравцям
	 * різну чергу з першої секунди, і дошки розійшлися б ще до першого ходу.
	 *
	 * Зворотні експерименти (AI-AGENT-PITFALLS-v8 § 1.1): вибір вернуто до `0` —
	 * червоніє «залежить від зерна»; `seededRandom(seed + 1)` замінено на
	 * `Math.random()` — червоніє «однаковий в обох». Обидва зроблені.
	 */
	it('перший хід залежить від зерна, і однаково в обох', () => {
		const starters = new Set<string | undefined>();
		for (const seed of [20260800, 20260817]) {
			const room = new LocalRoom(info({ seed }), members());
			const host = new PairsMatch(HOST, room.transport());
			const guest = new PairsMatch(GUEST, room.transport());
			const stop = [host.listen(), guest.listen()];

			expect(guest.actor?.id, `зерно ${seed}: клієнти розійшлися`).toBe(host.actor?.id);
			starters.add(host.actor?.id);
			stop.forEach((off) => off());
		}
		expect(starters.size, 'перший хід не залежить від зерна — він сталий').toBe(2);
	});

	it('доки кімната в лобі, дошка нічия', () => {
		const room = new LocalRoom(info({ status: 'lobby' }), members());
		const match = new PairsMatch(HOST, room.transport());
		const off = match.listen();
		expect(match.status).toBe('lobby');
		expect(match.actor, 'у лобі ходити нема кому').toBeNull();
		off();
	});
});

describe('хід їде журналом', () => {
	it('клік не малює нічого сам — малює хід, що приїхав', async () => {
		const { host, guest, stop } = table();
		const [first] = findPair(host);

		await host.flip(first);

		expect(host.game.slots[first].faceUp, 'у того, хто клікнув').toBe(true);
		expect(guest.game.slots[first].faceUp, 'і в сусіда — з того самого журналу').toBe(true);
		expect(board(guest)).toBe(board(host));
		stop();
	});

	it('зібрана пара лишає хід тому самому гравцеві', async () => {
		const { host, guest, stop } = table();
		const [a, b] = findPair(host);

		await host.flip(a);
		await host.flip(b);

		expect(host.game.slots[a].takenBy).toBe(HOST);
		expect(host.actor?.id, 'влучив — грає далі').toBe(HOST);
		expect(board(guest)).toBe(board(host));
		stop();
	});

	it('невдала пара передає хід — але лише коли її оголосили', async () => {
		const { host, guest, seen, stop } = table();
		const [a, b] = findMismatch(host);

		await host.flip(a);
		await host.flip(b);
		expect(host.actor?.id, 'дошка чекає на оголошення').toBe(HOST);
		expect(host.game.awaitingPeek).toBe(true);

		await host.resolve();
		/*
		 * ХІД ЗАПИСАНО, АЛЕ ЩЕ НЕ ЗАСТОСОВАНО: пара мусить побути на екрані свій
		 * час. Доти хід міняв дошку в ту саму мить, і суперник, який тиснув швидко,
		 * знімав пару в сусіда за мілісекунди — саме на це й скаржився автор.
		 */
		expect(host.actor?.id, 'пара зникла раніше за свій час').toBe(HOST);

		seen();
		expect(host.actor?.id).toBe(GUEST);
		expect(guest.myTurn, 'сусід дізнався про це з журналу').toBe(true);
		expect(board(guest)).toBe(board(host));
		stop();
	});

	it('перегортання оголошує ТОЙ САМИЙ гравець, а не чужий таймер', async () => {
		/*
		 * У соло паузу міряє таймер сторінки. Якби кожен пристрій міряв свою, дошки
		 * розійшлися б на той час, поки один уже перегорнув, а другий ще ні.
		 */
		const { host, guest, stop } = table();
		const [a, b] = findMismatch(host);
		await host.flip(a);
		await host.flip(b);

		await guest.resolve();
		expect(host.actor?.id, 'чуже оголошення нічого не змінило').toBe(HOST);
		stop();
	});
});

describe('чужі ходи нікого не розводять', () => {
	it('хід не в свою черга не означає нічого — і однаково в обох', async () => {
		const { host, guest, stop } = table();
		const before = board(host);
		const [first] = findPair(host);

		await guest.flip(first);

		expect(board(host), 'дошка не ворухнулася').toBe(before);
		expect(board(guest)).toBe(before);
		stop();
	});

	it('навіть дописаний напряму позачерговий хід відкидають ОБИДВА', async () => {
		// Клієнт міг би обійти перевірку в `flip()` і написати в журнал сам. Правила
		// застосування однакові в усіх, тож такий хід просто нічого не означає.
		const { room, host, guest, stop } = table();
		const before = board(host);

		const written = await room
			.transport()
			.append({ seq: 1, by: GUEST, type: 'flip', payload: { index: 0 } });

		expect(written, 'база такий запис приймає').toBe(true);
		expect(board(host), 'а правила — ні').toBe(before);
		expect(board(guest)).toBe(before);
		stop();
	});

	it('номер ходу зайнятий — другий хід зникає', async () => {
		const { room, host, stop } = table();
		const [first] = findPair(host);

		expect(
			await room.transport().append({ seq: 1, by: HOST, type: 'flip', payload: { index: first } })
		).toBe(true);
		expect(
			await room.transport().append({ seq: 1, by: HOST, type: 'flip', payload: { index: 3 } }),
			'той самий номер удруге не пишеться'
		).toBe(false);
		expect(room.moves).toHaveLength(1);
		stop();
	});
});

describe('глядач', () => {
	const watcher = (): Member => ({
		uid: WATCHER,
		name: 'Глядач',
		role: 'spectator',
		order: 3
	});

	it('бачить ту саму дошку, що й гравці', async () => {
		const { room, host, stop } = table([watcher()]);
		const eye = new PairsMatch(WATCHER, room.transport());
		const off = eye.listen();
		const [a] = findPair(host);

		await host.flip(a);

		expect(board(eye)).toBe(board(host));
		expect(eye.iAmSpectator).toBe(true);
		off();
		stop();
	});

	it('у черзі не стоїть і дописати не може', async () => {
		const { room, host, stop } = table([watcher()]);
		const eye = new PairsMatch(WATCHER, room.transport());
		const off = eye.listen();

		expect(eye.players.map((player) => player.uid)).toEqual([HOST, GUEST]);
		expect(eye.myTurn).toBe(false);

		await eye.flip(0);
		expect(room.moves, 'журнал не поповнився').toHaveLength(0);
		expect(board(eye)).toBe(board(host));
		off();
		stop();
	});
});

describe('пізній учасник відтворює, а не отримує', () => {
	it('той, хто підключився посеред партії, доганяє журналом', async () => {
		const { room, host, stop } = table();
		const [a, b] = findPair(host);
		await host.flip(a);
		await host.flip(b);

		// Третій пристрій підключається лише зараз — стану йому ніхто не надсилав.
		const late = new PairsMatch(GUEST, room.transport());
		const off = late.listen();

		expect(board(late)).toBe(board(host));
		expect(late.applied).toBe(2);
		off();
		stop();
	});

	it('кімната без складу (старша за поле) — новий гравець роздає дошку заново', () => {
		/*
		 * Черга рахується зі складу, а без нього — з поточних `members`, тож новий
		 * гравець означає іншу партію. Без переросданої дошки двоє рахували б чергу
		 * від різних списків. Ходів тут немає: посеред партії без складу правило бази
		 * ходу не пропускає (аудит 2026-09-25), тож кімната така — лише стара.
		 */
		const room = new LocalRoom(info({ roster: undefined }), members());
		const host = new PairsMatch(HOST, room.transport());
		const off = host.listen();
		expect(host.game.players, 'перевірка жива: роздано на двох').toHaveLength(2);

		room.setMembers([...members(), { uid: 'uid-third', name: 'Третій', role: 'player', order: 3 }]);

		expect(host.players).toHaveLength(3);
		expect(host.game.players, 'роздано заново — на трьох').toHaveLength(3);
		off();
	});
});

describe('кінець партії', () => {
	it('усі пари зібрано — ходити більше нема кому', async () => {
		const { host, guest, stop } = table();

		// Забираємо пари одну за одною: влучний хід лишається за тим самим гравцем,
		// тож усю партію грає господар.
		for (let taken = 0; taken < 4; taken++) {
			const [a, b] = findPair(host);
			await host.flip(a);
			await host.flip(b);
		}

		expect(host.game.gameOver).toBe(true);
		expect(host.actor, 'партія скінчилася').toBeNull();
		expect(host.game.takenPairs).toBe(4);
		expect(board(guest)).toBe(board(host));
		stop();
	});
});

describe('хід їде транспортом, а не лише в памʼяті', () => {
	it('хід без даних не несе порожнього поля', async () => {
		/*
		 * Закріплений дефект. `set()` у Firebase на `undefined` усередині обʼєкта
		 * КИДАЄ, тож хід `peek` (даних не несе) не записувався ніколи — дошка
		 * назавжди лишалася з двома відкритими картками. Помітити це на підставному
		 * транспорті було неможливо, бо той `undefined` приймав; тепер він так само
		 * суворий, і ця перевірка падає на регресії.
		 */
		const { room, host, stop } = table();
		const [a, b] = findMismatch(host);
		await host.flip(a);
		await host.flip(b);

		await host.resolve();

		const peek = room.moves.find((move) => move.type === 'peek');
		expect(peek, 'перегортання мусило дійти до транспорту').toBeTruthy();
		expect(Object.values(peek!).every((value) => value !== undefined)).toBe(true);
		expect('payload' in peek!, 'порожнього поля немає взагалі').toBe(false);
		stop();
	});

	it('жоден хід партії не містить undefined', async () => {
		const { room, host, stop } = table();
		const [a, b] = findPair(host);
		await host.flip(a);
		await host.flip(b);
		const [c, d] = findMismatch(host);
		await host.flip(c);
		await host.flip(d);
		await host.resolve();

		expect(room.moves.length).toBeGreaterThan(4);
		for (const move of room.moves) {
			for (const [key, value] of Object.entries(move)) {
				expect(value, `${move.type}.${key}`).not.toBeUndefined();
			}
		}
		stop();
	});
});

describe('швидкий клік не грає за суперника', () => {
	/**
	 * Дефект, який знайшов гравець.
	 *
	 * У соло третя картка навмисно гортає невдалу пару одразу — хто вже все
	 * запамʼятав, не мусить чекати таймера. У спільній партії те саме правило
	 * оберталося на дірку: перегортання передає хід суперникові, і та сама третя
	 * картка ставала ЙОГО першою — вибраною мною.
	 */
	it('клік по третій картці перегортає, а не відкриває суперникові його першу', async () => {
		const { host, guest, seen, stop } = table();
		const [a, b] = findMismatch(host);
		await host.flip(a);
		await host.flip(b);

		const third = host.game.slots.findIndex(
			(slot, index) => index !== a && index !== b && !slot.faceUp
		);
		await host.flip(third);

		/*
		 * ТРЕТІЙ КЛІК БІЛЬШЕ НЕ ВКОРОЧУЄ ПОКАЗ, і це вимога автора: «не можна
		 * впливати на інших гравців на скільки швидко у них не зникає картки».
		 *
		 * Хід `peek` записано одразу, тож черга поїде — але лише коли пара побула
		 * на екрані свій час. Доти третій клік знімав її в усіх негайно.
		 */
		expect(host.actor?.id, 'пара зникла раніше за свій час').toBe(HOST);
		seen();

		expect(host.actor?.id, 'хід перейшов').toBe(GUEST);
		expect(host.game.slots[third].faceUp, 'третя картка НЕ відкрита').toBe(false);
		expect(
			host.game.slots.filter((slot) => slot.faceUp),
			'дошка чиста'
		).toHaveLength(0);
		expect(board(guest)).toBe(board(host));
		stop();
	});

	/**
	 * ХІД СУПЕРНИКА ПОКАЗУЄТЬСЯ ПОВНІСТЮ — скільки завгодно швидко він не тисни.
	 *
	 * Скарга автора: «іноді хід противника показується на пару мілісекунд… не
	 * можна впливати на інших гравців на скільки швидко у них не зникає картки».
	 *
	 * Тут перевіряється саме те, що суперник цього більше не вирішує: журнал уже
	 * має `peek`, а дошка гостя пару ще ТРИМАЄ — доти, доки не витекла витримка
	 * ЙОГО годинника.
	 *
	 * Зворотний експеримент (AI-AGENT-PITFALLS-v8 § 1.1): прибрати виклик
	 * `#holdPeek` із `#apply` — пункт червоніє на першому ж `expect`. Зроблено.
	 */
	it('пара суперника не зникає раніше за свою витримку', async () => {
		const { room, host, guest, seen, tick, stop } = table();
		const [a, b] = findMismatch(host);
		await host.flip(a);
		await host.flip(b);
		expect(guest.game.awaitingPeek, 'гість побачив пару').toBe(true);

		// Суперник тисне третю картку одразу — це посилає `peek`.
		const third = host.game.slots.findIndex(
			(slot, index) => index !== a && index !== b && !slot.faceUp
		);
		await host.flip(third);
		expect(
			room.moves.some((move) => move.type === 'peek'),
			'перегортання мусило дійти до журналу'
		).toBe(true);

		// Майже вся витримка минула — пара все ще на екрані в обох.
		tick(PEEK_MS - 1);
		expect(guest.game.slots[a].faceUp, 'пара зникла в гостя раніше часу').toBe(true);
		expect(host.game.slots[a].faceUp, 'пара зникла у господаря раніше часу').toBe(true);

		tick(1);
		expect(guest.game.slots[a].faceUp, 'пара не зникла й після витримки').toBe(false);
		expect(board(guest), 'дошки розійшлися').toBe(board(host));
		seen();
		stop();
	});

	/**
	 * НАЗДОГАНЯННЯ ЖУРНАЛУ НЕ ЧЕКАЄ. Пізній учасник, перезавантаження сторінки —
	 * там пари, на які ніхто вже не дивиться, і витримка перетворила б вхід у
	 * партію на перегляд її в реальному часі.
	 */
	it('пізній учасник доганяє журнал без витримок', async () => {
		const { room, host, guest, seen, stop } = table();
		const [a, b] = findMismatch(host);
		await host.flip(a);
		await host.flip(b);
		await host.resolve();
		seen();
		/*
		 * Хід ПІСЛЯ перегортання, і робить його ГІСТЬ: перегортання передало чергу,
		 * тож господар зараз нічого дописати не може. Саме цей хід і означає
		 * «журнал поїхав далі», тобто на пару вже ніхто не дивиться.
		 */
		const next = guest.game.slots.findIndex((slot) => !slot.faceUp && slot.takenBy === null);
		await guest.flip(next);
		expect(room.moves.length, 'журнал не поїхав далі').toBeGreaterThan(3);

		const clock = { now: () => 0, after: () => () => {} };
		const late = new PairsMatch('uid-late', room.transport(), clock);
		const off = late.listen();

		expect(late.applied, 'новачок застряг на перегортанні').toBe(room.moves.length);
		expect(board(late), 'дошка новачка не збіглася').toBe(board(host));
		off();
		stop();
	});

	it('дописаний напряму хід через паузу відкидають обидва', async () => {
		// Той самий обхід, але вручну: перевірку в `flip()` можна обійти записом.
		const { room, host, guest, stop } = table();
		const [a, b] = findMismatch(host);
		await host.flip(a);
		await host.flip(b);
		const before = board(host);

		const third = host.game.slots.findIndex(
			(slot, index) => index !== a && index !== b && !slot.faceUp
		);
		await room.transport().append({ seq: 3, by: HOST, type: 'flip', payload: { index: third } });

		expect(board(host), 'дошка не ворухнулася').toBe(before);
		expect(board(guest)).toBe(before);
		stop();
	});

	it('після влучної пари клік і далі відкриває — швидкість не загубилася', async () => {
		const { host, stop } = table();
		const [a, b] = findPair(host);
		await host.flip(a);
		await host.flip(b);

		const next = host.game.slots.findIndex((slot) => slot.takenBy === null);
		await host.flip(next);

		expect(host.game.slots[next].faceUp, 'влучив — грає далі й без паузи').toBe(true);
		stop();
	});
});

describe('господар — той, кого назвала кімната', () => {
	it('господар лишається господарем, навіть коли не перший у складі', () => {
		/*
		 * Дефект живого прогону: сторінка рахувала господаря як «перший у списку», а
		 * база віддає склад за алфавітом ключів. Щойно заходив хтось із меншим `uid`,
		 * кнопка «Почати» зникала — у самого господаря.
		 */
		const room = new LocalRoom(info({ status: 'lobby' }), [
			{ uid: 'aaa-guest', name: 'Гість', role: 'player', order: 2 },
			{ uid: HOST, name: 'Господар', role: 'player', order: 1 }
		]);
		const match = new PairsMatch(HOST, room.transport());
		const off = match.listen();

		expect(match.members[0].uid, 'у складі він НЕ перший').not.toBe(HOST);
		expect(match.hostUid).toBe(HOST);
		off();
	});

	it('черга рахується за входом, а не за порядком у списку', () => {
		// Без складу — щоб черга справді бралася з `members` і їхнього `order`.
		const room = new LocalRoom(info({ roster: undefined }), [
			{ uid: 'aaa-guest', name: 'Гість', role: 'player', order: 2 },
			{ uid: HOST, name: 'Господар', role: 'player', order: 1 }
		]);
		const match = new PairsMatch(HOST, room.transport());
		const off = match.listen();

		expect(match.players.map((player) => player.uid)).toEqual([HOST, 'aaa-guest']);
		expect(match.actor?.id, 'перший хід у того, хто зайшов першим').toBe(HOST);
		off();
	});
});

describe('нова партія в тій самій кімнаті', () => {
	it('нове зерно роздає іншу колоду й стирає журнал', async () => {
		const { room, host, guest, stop } = table();
		const [a, b] = findPair(host);
		await host.flip(a);
		await host.flip(b);
		const before = board(host);

		await room.transport().restart(777, rosterOf(members()));

		expect(room.moves, 'журнал порожній').toHaveLength(0);
		expect(host.applied).toBe(0);
		expect(board(host), 'колода інша').not.toBe(before);
		expect(board(guest), 'і однакова в обох').toBe(board(host));
		expect(host.actor?.id, 'перший хід знову за першим').toBe(HOST);
		stop();
	});
});

/**
 * Межа очікування: суперник зник, і партія не мусить висіти назавжди.
 *
 * Головне, що тут доводиться, — **присутність не впливає на стан партії**.
 * Присутність гасне сама (`onDisconnect`) і не лежить у журналі, тож вона лише
 * вмикає кнопку. Змінює стан рівно один хід — `yield`, — і його законність усі
 * учасники перевіряють однаково, за серверними позначками часу з журналу.
 *
 * Час тут «серверний» і рухається `room.tick()`. Не `Date.now()`: перевірка, що
 * залежить від справжнього годинника, або чекає реальні секунди, або зеленіє
 * випадково.
 */
describe('суперник відпав', () => {
	/** Трохи більше за межу — щоб перетин був однозначним. */
	const PAST_LIMIT = TURN_LIMIT_MS + 1000;

	it('до часу забрати чергу не можна — і кнопки немає', async () => {
		const { room, host, guest, stop } = table();
		// Хід за господарем, чекає гість.
		expect(host.actor?.id).toBe(HOST);

		room.tick(TURN_LIMIT_MS - 1000);
		expect(guest.canYieldAt(room.tick(0)), 'межа ще не вийшла').toBe(false);

		await guest.yieldTurn(room.tick(0));
		expect(room.moves, 'зарано — ходу немає').toHaveLength(0);
		expect(host.actor?.id, 'черга не зрушила').toBe(HOST);
		stop();
	});

	it('після межі чергу забирають — і однаково в обох', async () => {
		const { room, host, guest, stop } = table();

		const now = room.tick(PAST_LIMIT);
		expect(guest.canYieldAt(now), 'межа вийшла').toBe(true);

		await guest.yieldTurn(now);

		expect(host.actor?.id, 'черга перейшла до того, хто чекав').toBe(GUEST);
		expect(guest.actor?.id, 'і так само в другого').toBe(GUEST);
		expect(board(guest)).toBe(board(host));
		stop();
	});

	it('свою чергу віддати не можна: це був би спосіб пропустити невигідний хід', async () => {
		const { room, host, stop } = table();
		const now = room.tick(PAST_LIMIT);

		expect(host.canYieldAt(now), 'моя черга — кнопки немає').toBe(false);
		await host.yieldTurn(now);
		expect(room.moves).toHaveLength(0);
		stop();
	});

	it('дописаний напряму yield до часу відкидають обидва', async () => {
		// Кнопки немає, але запис у журнал можна зробити руками. Правила
		// застосування мусять відкинути такий хід у ВСІХ, а не лише в UI.
		const { room, host, guest, stop } = table();
		room.tick(1000);

		await room.transport().append({ seq: 1, by: GUEST, type: 'yield' });

		expect(host.actor?.id, 'черга не зрушила').toBe(HOST);
		expect(guest.actor?.id).toBe(HOST);
		expect(host.applied, 'номер журналу зайнято — хід просто нічого не означає').toBe(1);
		stop();
	});

	it('глядач чергу не забирає', async () => {
		const watcher: Member = { uid: WATCHER, name: 'Глядач', role: 'spectator', order: 3 };
		const { room, host, stop } = table([watcher]);
		const eye = new PairsMatch(WATCHER, room.transport());
		const off = eye.listen();

		const now = room.tick(PAST_LIMIT);
		expect(eye.canYieldAt(now), 'глядач у черзі не стоїть').toBe(false);

		await room.transport().append({ seq: 1, by: WATCHER, type: 'yield' });
		expect(host.actor?.id, 'черга не зрушила').toBe(HOST);

		off();
		stop();
	});

	it('відкрита картка того, хто пішов, закривається — очікування не спосіб підглянути', async () => {
		const { room, host, guest, stop } = table();
		const [a] = findMismatch(host);
		await host.flip(a);
		expect(host.game.slots[a].faceUp, 'картку відкрито').toBe(true);

		await guest.yieldTurn(room.tick(PAST_LIMIT));

		expect(host.game.slots[a].faceUp, 'і закрито разом із передачею черги').toBe(false);
		expect(board(guest)).toBe(board(host));
		stop();
	});

	it('сміттєві ходи НЕ подовжують очікування', async () => {
		/*
		 * Дірка, яку це закриває. Номер у журналі займає будь-який учасник: правило
		 * бази дозволяє створити хід, підписаний своїм uid, а законність перевіряють
		 * уже правила гри. Якби відлік зсував кожен доданий хід, глядач міг би
		 * дописувати сміття раз на хвилину — і той, чий партнер зник, не забрав би
		 * чергу НІКОЛИ.
		 */
		const watcher: Member = { uid: WATCHER, name: 'Глядач', role: 'spectator', order: 3 };
		const { room, guest, stop } = table([watcher]);

		room.tick(PAST_LIMIT - 1000);
		// Глядач дописує щось своє — законним ходом це не є.
		await room.transport().append({ seq: 1, by: WATCHER, type: 'flip', payload: { index: 0 } });
		const now = room.tick(1000);

		expect(guest.canYieldAt(now), 'межа все одно вийшла').toBe(true);
		await guest.yieldTurn(now);
		expect(guest.actor?.id, 'чергу забрано').toBe(GUEST);
		stop();
	});

	it('відлік першої черги йде від початку партії, а не від нуля', async () => {
		// Суперник, який зайшов у кімнату й одразу зник, інакше тримав би першу
		// чергу назавжди: межі очікування не було б від чого рахувати.
		const { room, guest, stop } = table();
		expect(guest.turnSince, 'позначка початку партії є').not.toBeNull();
		expect(guest.yieldReadyAt).toBe((guest.turnSince ?? 0) + TURN_LIMIT_MS);
		expect(guest.canYieldAt(room.tick(PAST_LIMIT))).toBe(true);
		stop();
	});

	it('після власного ходу відлік починається заново', async () => {
		const { room, host, guest, stop } = table();
		room.tick(PAST_LIMIT);

		// Господар усе-таки зіграв — отже, він на місці.
		const [a, b] = findPair(host);
		await host.flip(a);
		await host.flip(b);

		expect(guest.canYieldAt(room.tick(0)), 'відлік зсунувся на щойно зроблений хід').toBe(false);
		stop();
	});

	it('у кімнаті партія скінчилася — забирати нічого', async () => {
		const { room, host, guest, stop } = table();
		await room.transport().setStatus('over');
		expect(guest.yieldReadyAt, 'межа незастосовна').toBeNull();
		expect(guest.canYieldAt(room.tick(PAST_LIMIT))).toBe(false);
		expect(host.status).toBe('over');
		stop();
	});

	/**
	 * ЗАВЕРШИТИ ПАРТІЮ — друга дія того, хто лишився, і та сама умова.
	 *
	 * Задача: партію, з якої суперник не вернувся, доти не завершувало НІЩО.
	 * Забирати хід можна було вічно, тобто гра на двох тихо вироджувалась у
	 * пасьянс, а екран підсумку оголошував перемогу над відсутнім.
	 *
	 * Чому це ХІД, а не переведення кімнати в `over`: право на це має лише
	 * господар, а лишається на дошці частіше саме гість — пішов той, хто
	 * роздавав. Тож законність рахується з журналу й збігається в усіх.
	 */
	it('після межі партію завершує той, хто лишився — і бачать це обидва', async () => {
		const { room, host, guest, stop } = table();
		const now = room.tick(PAST_LIMIT);

		await guest.endMatch(now);

		expect(guest.endedBy, 'завершив той, хто лишився').toBe(GUEST);
		expect(host.endedBy, 'і господар бачить те саме').toBe(GUEST);
		expect(guest.over, 'партії немає').toBe(true);
		expect(host.over).toBe(true);
		expect(host.actor, 'черги більше ні в кого').toBeNull();
		// Дошка НЕ догра́на: завершення не вигадує зібраних пар.
		expect(host.game.gameOver, 'це не «всі пари знайдено»').toBe(false);
		stop();
	});

	it('до часу партію не завершити', async () => {
		const { room, host, guest, stop } = table();
		room.tick(TURN_LIMIT_MS - 1000);

		await guest.endMatch(room.tick(0));

		expect(room.moves, 'зарано — ходу немає').toHaveLength(0);
		expect(guest.over).toBe(false);
		expect(host.endedBy).toBeNull();
		stop();
	});

	it('той, чия черга, партію не завершує: це був би спосіб утекти з поразки', async () => {
		const { room, host, stop } = table();
		const now = room.tick(PAST_LIMIT);

		await host.endMatch(now);

		expect(room.moves).toHaveLength(0);
		expect(host.over).toBe(false);
		stop();
	});

	it('дописаний напряму end до часу відкидають обидва', async () => {
		// Кнопки немає, але запис у журнал можна зробити руками. Правила
		// застосування мусять відкинути такий хід у ВСІХ, а не лише в UI.
		const { room, host, guest, stop } = table();
		room.tick(1000);

		await room.transport().append({ seq: 1, by: GUEST, type: 'end' });

		expect(guest.over, 'хід нічого не означає').toBe(false);
		expect(host.over).toBe(false);
		expect(host.applied, 'номер журналу зайнято').toBe(1);
		stop();
	});

	it('глядач партію не завершує', async () => {
		const watcher: Member = { uid: WATCHER, name: 'Глядач', role: 'spectator', order: 3 };
		const { room, host, stop } = table([watcher]);
		const eye = new PairsMatch(WATCHER, room.transport());
		const off = eye.listen();

		const now = room.tick(PAST_LIMIT);
		await eye.endMatch(now);

		expect(room.moves, 'глядач у черзі не стоїть').toHaveLength(0);
		expect(host.over).toBe(false);
		off();
		stop();
	});

	/**
	 * ЗАВЕРШЕНА ПАРТІЯ НЕ ПРИЙМАЄ ХОДІВ — і це найдорожча перевірка блока.
	 *
	 * Дефект, який вона ловить, видно лише в журналі: при завершенні через
	 * стояння `game.gameOver` лишається `false` (дошка ж не догра́на), тож
	 * загальна перевірка «хід від того, чия черга» пропускала `flip` — і дошка
	 * мінялася в партії, якої вже немає. Кнопок для цього немає, але дописати
	 * хід у журнал можна руками, і тоді його застосували б УСІ однаково.
	 */
	it('після завершення журнал більше нічого не змінює', async () => {
		const { room, host, guest, stop } = table();
		await guest.endMatch(room.tick(PAST_LIMIT));
		const frozen = board(host);

		const [a, b] = findPair(host);
		await room.transport().append({ seq: 2, by: HOST, type: 'flip', payload: { index: a } });
		await room.transport().append({ seq: 3, by: HOST, type: 'flip', payload: { index: b } });
		await room.transport().append({ seq: 4, by: GUEST, type: 'end' });

		expect(board(host), 'дошка не ворухнулася').toBe(frozen);
		expect(board(guest), 'і в другого так само').toBe(frozen);
		expect(host.endedBy, 'завершив однаково той самий').toBe(GUEST);
		stop();
	});

	it('нова роздача скидає завершення', async () => {
		// Без цього «Зіграти ще» віддавало б нову дошку, яку неможливо грати:
		// журнал новий, а позначка «партію завершено» лишилася б від попередньої.
		const { room, host, guest, stop } = table();
		await guest.endMatch(room.tick(PAST_LIMIT));
		expect(host.over).toBe(true);

		await room.transport().restart(777, rosterOf(members()));

		expect(host.endedBy, 'позначку знято').toBeNull();
		expect(guest.endedBy).toBeNull();
		expect(host.over, 'партію можна грати').toBe(false);
		expect(host.actor, 'черга є').not.toBeNull();
		stop();
	});

	/**
	 * ВІДЛІК ДО АВТОМАТИЧНОГО СТАРТУ — і головне в ньому те, що його бачать ОБОЄ.
	 *
	 * Саме заради цього позначка живе в кімнаті, а не в памʼяті господаря: той, хто
	 * зайшов другим, кнопки «Почати» не має зовсім, і без спільного поля партія
	 * починалася б для нього раптово. Перевіряється це двома учасниками в одному
	 * процесі — тобто рівно тим, задля чого й існує підставний транспорт.
	 */
	describe('відлік до автоматичного старту', () => {
		it('увімкнений господарем — видно обом', async () => {
			const { room, host, guest, stop } = table();
			expect(host.countdownAt, 'спочатку відліку немає').toBeNull();

			await room.transport().setCountdown(true);

			expect(host.countdownAt, 'господар бачить').not.toBeNull();
			expect(guest.countdownAt, 'гість бачить те саме').toBe(host.countdownAt);
			stop();
		});

		it('скасований — зникає в обох', async () => {
			const { room, host, guest, stop } = table();
			await room.transport().setCountdown(true);
			await room.transport().setCountdown(false);

			expect(host.countdownAt).toBeNull();
			expect(guest.countdownAt).toBeNull();
			stop();
		});

		/*
		 * Стале число читалося б як «відлік іде» щоразу, коли хтось повернеться в
		 * кімнату після партії, — і кнопка «Не починати» висіла б у грі, яка вже
		 * почалася. Тому початок партії гасить позначку ТИМ САМИМ записом.
		 */
		it('початок партії гасить відлік', async () => {
			const { room, host, guest, stop } = table();
			// Відлік іде в ЛОБІ: старт поверх партії, що вже йде, — дубль, і база його відкидає (A2).
			await room.transport().setStatus('lobby');
			await room.transport().setCountdown(true);
			await room.transport().setStatus('playing');

			expect(host.countdownAt, 'у господаря погасло').toBeNull();
			expect(guest.countdownAt, 'і в гостя').toBeNull();
			expect(host.status).toBe('playing');
			stop();
		});

		/**
		 * РЕЖИМ КІМНАТИ — те, чого бракувало, і головна перевірка цього блока.
		 *
		 * Автор заміряв дефект так: натиск «не починати» скидав таймер, і той
		 * запускався сам. Причина була не в кнопці, а в тому, що відлік залежав
		 * ЛИШЕ від складу — двоє гравців означало «відлік мусить іти». Тому
		 * скасування жило один такт.
		 *
		 * Тут перевіряється саме та властивість, яку просив автор: після
		 * перемикання режиму позначка відліку зникає й НЕ вертається сама.
		 */
		it('перемикання режиму гасить відлік і тримає скасування', async () => {
			const { room, host, guest, stop } = table();
			await room.transport().setAutoStart(true);
			await room.transport().setCountdown(true);
			expect(host.countdownAt, 'відлік іде').not.toBeNull();

			// Це і є «не починати»: воно міняє РЕЖИМ, а не гасить таймер.
			await room.transport().setAutoStart(false);

			expect(host.autoStart, 'режим виключено').toBe(false);
			expect(guest.autoStart, 'і гість це бачить').toBe(false);
			expect(host.countdownAt, 'позначка відліку знята').toBeNull();
			expect(guest.countdownAt, 'і в гостя').toBeNull();
			stop();
		});

		/**
		 * Кімната, створена руками, САМА не починається.
		 *
		 * Відсутнє поле трактується як «виключено», і саме цей бік безпечніший:
		 * партія, що почалася сама там, де цього не просили, гірша за партію, яку
		 * треба почати кнопкою. Так само поводяться кімнати старших збірок.
		 */
		it('без поля режим виключений', () => {
			const { host, guest, stop } = table();
			expect(host.autoStart).toBe(false);
			expect(guest.autoStart).toBe(false);
			stop();
		});
	});
});

/**
 * ВІДЛУННЯ, ЯКЕ БАЗА ВІДКИНУЛА.
 *
 * Firebase показує власний запис ОДРАЗУ, ще до відповіді бази, і прибирає його,
 * якщо база відмовила. Сценарій, знайдений аудитом 2026-09-23: той, чия черга,
 * пропав на хвилину й повернувся з тапом; суперник тим часом забрав чергу, і
 * `yield` зайняв той самий номер. Доти контролер застосовував власне відлуння,
 * вважав номер застосованим і пропускав чужий `yield` назавжди — два пристрої з
 * однаковим журналом показували різні дошки до перезавантаження.
 *
 * Зворотний експеримент: повернути в `#apply` умову
 * `snapshot.moves.length < this.applied` замість `#rewritten(snapshot)` — перший
 * випадок червоніє.
 */
describe('відлуння, яке база відкинула', () => {
	/** Транспорт, у який знімки подає сам тест — рівно в тому порядку, що й SDK. */
	function scripted() {
		let deliver: ((snapshot: RoomSnapshot) => void) | null = null;
		const transport: RoomTransport = {
			watch: (onSnapshot) => {
				deliver = onSnapshot;
				return () => (deliver = null);
			},
			append: async () => false,
			setStatus: async () => {},
			restart: async () => {},
			setCountdown: async () => {},
			setAutoStart: async () => {},
			setConfig: async () => {},
			removeMember: async () => {},
			touch: async () => {},
			takeLead: async () => false,
			now: () => 0
		};
		return { transport, push: (snapshot: RoomSnapshot) => deliver?.(snapshot) };
	}

	const START = 1_000_000;
	const snapshotWith = (moves: Move[]): RoomSnapshot => ({
		info: info({ startedAt: START }),
		members: members(),
		moves
	});

	it('чужий хід на номері мого відкинутого застосовується, і дошки збігаються', () => {
		const late = START + TURN_LIMIT_MS + 1_000;
		const mine = scripted();
		const reference = scripted();
		const host = new PairsMatch(HOST, mine.transport);
		const truth = new PairsMatch(HOST, reference.transport);
		host.listen();
		truth.listen();

		mine.push(snapshotWith([]));
		reference.push(snapshotWith([]));
		expect(host.actor?.id, 'на цьому зерні починає господар').toBe(HOST);
		const [first] = findPair(host);

		// Відлуння: мій тап на номері 1 — ще до відповіді бази.
		mine.push(
			snapshotWith([{ seq: 1, by: HOST, type: 'flip', at: late, payload: { index: first } }])
		);
		expect(host.applied, 'відлуння застосоване — саме це й робить SDK').toBe(1);
		const echoed = board(host);

		// База відмовила: номер 1 устиг зайняти `yield` гостя.
		const yielded: Move = { seq: 1, by: GUEST, type: 'yield', at: late - 500 };
		mine.push(snapshotWith([yielded]));
		reference.push(snapshotWith([yielded]));

		expect(host.actor?.id, 'черга мусить бути в гостя — він її забрав').toBe(GUEST);
		expect(board(host), 'відлуння мусить зникнути з дошки').not.toBe(echoed);
		expect(board(host), 'дошка — як у того, хто відлуння не бачив').toBe(board(truth));
	});

	/** Скільки разів у журнал пішов рядок про відкат. */
	const reDealt = (spy: { mock: { calls: unknown[][] } }) =>
		spy.mock.calls.filter((call) => call[1] === 'pairs board re-dealt').length;

	/**
	 * ВЛАСНИЙ ХІД ПРИЇЖДЖАЄ ДВІЧІ: спершу з часом, який SDK оцінив сам, тоді із
	 * серверним (аудит 2026-09-25). Доти час входив у підпис ходу, і кожен власний
	 * хід писав у журнал «board re-dealt» — справжній відкат тонув у шумі.
	 *
	 * Зворотний експеримент: повернути `at` у підпис — червоніє.
	 */
	it('сервер уточнив час власного ходу — не відкат: у журнал не йде, черга від серверного', () => {
		const mine = scripted();
		const host = new PairsMatch(HOST, mine.transport);
		host.listen();
		mine.push(snapshotWith([]));
		const [first] = findPair(host);
		const flip = (at: number): Move => ({
			seq: 1,
			by: HOST,
			type: 'flip',
			at,
			payload: { index: first }
		});
		const info = vi.spyOn(logService, 'info');

		mine.push(snapshotWith([flip(START + 1_000)]));
		mine.push(snapshotWith([flip(START + 1_040)]));

		expect(reDealt(info)).toBe(0);
		expect(host.applied).toBe(1);
		expect(host.turnSince, 'черга — від серверного часу').toBe(START + 1_040);
		info.mockRestore();
	});

	/**
	 * ЗАКРИТА ПАРА НЕ РОЗКРИВАЄТЬСЯ ЗНОВУ (аудит 2026-09-26). Власний `peek` приїжджає
	 * двічі, і другий приїзд — із серверним часом — перепрогонює журнал. Доти
	 * перепрогін тримав уже закриту невдалу пару ще `PEEK_MS`: картки розкривалися,
	 * черга верталася до того, хто пару закрив, а його тап ішов дублем у журнал.
	 *
	 * Зворотний експеримент: тримати `peek` і тоді, коли він уже був застосований,
	 * — червоніє.
	 */
	it('сервер уточнив час мого `peek` — закрита пара лишається закритою, черга в суперника', () => {
		const mine = scripted();
		const paced = fakeClock();
		const host = new PairsMatch(HOST, mine.transport, paced.clock);
		host.listen();
		mine.push(snapshotWith([]));
		const [a, b] = findMismatch(host);
		const flips: Move[] = [
			{ seq: 1, by: HOST, type: 'flip', at: START + 1_000, payload: { index: a } },
			{ seq: 2, by: HOST, type: 'flip', at: START + 1_010, payload: { index: b } }
		];
		const peek = (at: number): Move => ({ seq: 3, by: HOST, type: 'peek', at });

		mine.push(snapshotWith(flips));
		expect(host.game.awaitingPeek, 'перевірка жива: невдала пара відкрита').toBe(true);
		paced.tick(PEEK_MS);
		// Відлуння мого `peek` — з часом, який SDK оцінив сам.
		mine.push(snapshotWith([...flips, peek(START + 2_300)]));
		expect(host.actor?.id, 'перевірка жива: пару закрито, черга в гостя').toBe(GUEST);

		// Той самий `peek` — уже із серверним часом.
		mine.push(snapshotWith([...flips, peek(START + 2_340)]));

		expect(host.game.awaitingPeek, 'закрита пара розкрилася знову').toBe(false);
		expect(host.actor?.id, 'черга повернулася до того, хто пару закрив').toBe(GUEST);
		expect(host.applied).toBe(3);
	});

	it('справжній відкат — у журналі рівно раз', () => {
		const mine = scripted();
		const host = new PairsMatch(HOST, mine.transport);
		host.listen();
		mine.push(snapshotWith([]));
		const [first] = findPair(host);
		const info = vi.spyOn(logService, 'info');

		mine.push(
			snapshotWith([{ seq: 1, by: HOST, type: 'flip', at: START + 1, payload: { index: first } }])
		);
		mine.push(snapshotWith([{ seq: 1, by: GUEST, type: 'yield', at: START + 2 }]));

		expect(reDealt(info)).toBe(1);
		info.mockRestore();
	});

	it('власний хід, що пройшов, дошки не перероздає і не розводить', async () => {
		const room = new LocalRoom(info(), members());
		const host = new PairsMatch(HOST, room.transport({ echo: true }));
		const guest = new PairsMatch(GUEST, room.transport());
		const stop = [host.listen(), guest.listen()];

		const [a, b] = findPair(host);
		await host.flip(a);
		await host.flip(b);

		expect(host.applied).toBe(2);
		expect(board(host)).toBe(board(guest));
		stop.forEach((off) => off());
	});

	it('відкинутий запис через LocalRoom із відлунням теж зводиться до спільної дошки', async () => {
		const room = new LocalRoom(info(), members());
		const hostTransport = room.transport();
		const guestTransport = room.transport({ echo: true });
		const host = new PairsMatch(HOST, hostTransport);
		const guest = new PairsMatch(GUEST, guestTransport);
		const stop = [host.listen(), guest.listen()];

		const [a] = findPair(host);
		await host.flip(a);
		// Гість пише на вже зайнятий номер — база відмовить, а відлуння встигне.
		const accepted = await guestTransport.append({
			seq: 1,
			by: GUEST,
			type: 'flip',
			payload: { index: a === 0 ? 1 : 0 }
		});

		expect(accepted, 'номер був зайнятий').toBe(false);
		expect(board(guest), 'після відкату в гостя та сама дошка').toBe(board(host));
		stop.forEach((off) => off());
	});
});

/**
 * ЗАМОРОЖЕНИЙ СКЛАД: вихід гравця посеред партії не перероздає дошку.
 *
 * Доти склад виводився з поточних `members`, і рядок, що зник посеред партії
 * (смуга «Вас чекають» → «Вийти»), змінював роздачу всім: кожен роздавав заново й
 * прокручував журнал з іншою чергою — зібрані пари зникали, ходи вибулого
 * відкидалися, а за ними й чужі (аудит 2026-09-23). Тепер склад — у `info.roster`,
 * і пишуть його лише старт і реванш.
 *
 * Зворотний експеримент: у `PairsMatch.players` брати `playersOf(this.members)`
 * замість складу — червоніють усі три випадки (третій — тим, що черга вибулого
 * після виходу перескакувала сама, без ходу в журналі).
 */
describe('заморожений склад', () => {
	const THIRD = 'uid-third';
	const PAST_LIMIT = TURN_LIMIT_MS + 1000;
	const trio = (): Member[] => [
		...members(),
		{ uid: THIRD, name: 'Третій', role: 'player', order: 3 }
	];

	function party() {
		const room = new LocalRoom(info({ roster: rosterOf(trio()) }), trio());
		const paced = fakeClock();
		const seats = new Map(
			[HOST, GUEST, THIRD].map((uid) => [uid, new PairsMatch(uid, room.transport(), paced.clock)])
		);
		const stops = [...seats.values()].map((match) => match.listen());
		const seat = (uid: string | undefined) => {
			const match = uid ? seats.get(uid) : undefined;
			if (!match) throw new Error(`немає місця для ${uid}`);
			return match;
		};
		return {
			room,
			host: seat(HOST),
			seat,
			seen: () => paced.tick(PEEK_MS),
			/** Третій іде назовсім: його рядок складу зникає разом із підпискою. */
			leave: () => {
				stops[2]();
				room.setMembers(members());
			},
			stop: () => stops.forEach((off) => off())
		};
	}

	/** Промах того, чия черга: хід переходить до наступного. */
	async function miss(table: ReturnType<typeof party>) {
		const actor = table.seat(table.host.actor?.id);
		const [a, b] = findMismatch(actor);
		await actor.flip(a);
		await actor.flip(b);
		await actor.resolve();
		table.seen();
	}

	it('вихід гравця посеред партії не перероздає дошку', async () => {
		const table = party();
		const actor = table.seat(table.host.actor?.id);
		const [a, b] = findPair(actor);
		await actor.flip(a);
		await actor.flip(b);
		const before = board(table.host);
		const applied = table.host.applied;

		table.leave();

		expect(
			table.host.players.map((player) => player.uid),
			'склад партії змінився разом зі складом кімнати'
		).toEqual([HOST, GUEST, THIRD]);
		expect(table.host.players[2].name, 'вибулого й далі названо').toBe('Третій');
		expect(board(table.host), 'дошку перероздано').toBe(before);
		expect(table.host.applied).toBe(applied);
		table.stop();
	});

	it('пізній глядач роздає ту саму дошку й бачить імʼя вибулого', async () => {
		const table = party();
		await miss(table);
		table.leave();

		const lateClock = fakeClock();
		const late = new PairsMatch(WATCHER, table.room.transport(), lateClock.clock);
		const off = late.listen();
		// Останній хід журналу — `peek`, тож новий глядач іще показує пару свій час.
		lateClock.tick(PEEK_MS);

		expect(board(late)).toBe(board(table.host));
		expect(late.players.map((player) => player.name)).toEqual(['Господар', 'Гість', 'Третій']);
		expect(late.iAmSpectator).toBe(true);
		off();
		table.stop();
	});

	// Рядок зник БЕЗ ходу `leave` (стара збірка, чи прибрав господар): тоді — межа очікування.
	it('хід вибулого забирають через межу очікування, як у будь-кого, хто стоїть', async () => {
		const table = party();
		for (let turn = 0; turn < 3 && table.host.actor?.id !== THIRD; turn++) await miss(table);
		expect(table.host.actor?.id, 'черга не дійшла до третього').toBe(THIRD);
		table.leave();
		const guest = table.seat(GUEST);
		expect(table.host.actor?.id, 'вихід сам по собі перекинув чергу').toBe(THIRD);
		expect(guest.canYieldAt(table.room.tick(0)), 'до межі — не можна').toBe(false);

		await guest.yieldTurn(table.room.tick(PAST_LIMIT));

		expect(table.host.actor?.id, 'черга пішла далі').not.toBe(THIRD);
		expect(board(guest)).toBe(board(table.host));
		table.stop();
	});

	/**
	 * ПІШОВ НАЗОВСІМ — ХІД `leave` ТИМ САМИМ ЗАПИСОМ (аудит 2026-09-24). Доти смуга
	 * «Вас чекають» → «Вийти» прибирала лише рядок складу, а склад заморожено: кожна
	 * черга вибулого коштувала решті півтори хвилини й ручне «забрати хід».
	 *
	 * Зворотні експерименти: не застосовувати `leave` — червоніють перші два; не
	 * пропускати вибулих після кожного ходу — другий; не скидати їх при новій
	 * роздачі — останній.
	 */
	async function leaveForGood(table: ReturnType<typeof party>, uid = THIRD) {
		await table.room.transport().append({ seq: table.host.applied + 1, by: uid, type: 'leave' });
		table.leave();
	}

	it('черга того, хто пішов назовсім, іде далі одразу', async () => {
		const table = party();
		for (let turn = 0; turn < 3 && table.host.actor?.id !== THIRD; turn++) await miss(table);
		expect(table.host.actor?.id, 'перевірка жива: черга в третього').toBe(THIRD);

		await leaveForGood(table);

		expect(table.host.left).toEqual([THIRD]);
		expect(table.host.actor?.id, 'черга досі в того, хто пішов').not.toBe(THIRD);
		expect(board(table.seat(GUEST))).toBe(board(table.host));
		table.stop();
	});

	it('і далі черга того, хто пішов, пропускається', async () => {
		const table = party();
		if (table.host.actor?.id === THIRD) await miss(table);
		await leaveForGood(table);

		for (let turn = 0; turn < 6; turn++) {
			await miss(table);
			expect(table.host.actor?.id, `промах ${turn + 1}: черга в того, хто пішов`).not.toBe(THIRD);
		}
		table.stop();
	});

	it('`leave` від того, кого в партії немає, нічого не означає', async () => {
		const table = party();
		table.room.setMembers([
			...trio(),
			{ uid: WATCHER, name: 'Глядач', role: 'spectator', order: 4 }
		]);
		const before = board(table.host);

		await table.room
			.transport()
			.append({ seq: table.host.applied + 1, by: WATCHER, type: 'leave' });

		expect(table.host.left).toEqual([]);
		expect(board(table.host)).toBe(before);
		table.stop();
	});

	it('реванш повертає в чергу всіх зі складу', async () => {
		const table = party();
		await leaveForGood(table);
		table.room.setMembers(trio());

		await table.room.transport().restart(777, rosterOf(trio()));

		expect(table.host.left).toEqual([]);
		table.stop();
	});
});

/**
 * ХІД ЛОБІ НЕ ЗАСТОСОВУЄТЬСЯ (шостий аудит, хвости A2): у лобі журнал приймає лише
 * `lead`, а старт стирає його тим самим записом. Застосований `lead` із лобі робив би
 * стерте на старті схожим на відкат — і в журнал ішло «pairs board re-dealt» без відкату.
 *
 * Зворотний експеримент: застосовувати ходи й у лобі — червоніє.
 */
describe('журнал лобі', () => {
	it('ведення, підхоплене в лобі, і старт не пишуть «перероздано»', async () => {
		const lobby = { ...info(), status: 'lobby' as const, roster: undefined };
		const room = new LocalRoom(lobby, members());
		room.setPresent([GUEST]);
		const guest = new PairsMatch(GUEST, room.transport({ as: GUEST }));
		const stop = guest.listen();
		const said = vi.spyOn(logService, 'info');

		expect(await guest.takeLead(), 'ведення в лобі — законне').toBe(true);
		await room.transport({ as: GUEST }).setStatus('playing', rosterOf(members()));

		expect(said.mock.calls.map((call) => call[1])).not.toContain('pairs board re-dealt');
		expect(guest.applied).toBe(0);
		stop();
	});
});

describe('пауза черги (hold) та дії при зниклому гравці (drop / away end)', () => {
	it('`holdTurn` подовжує межу поточної черги однаково на обох пристроях і скидається на наступному ході', async () => {
		const { room, host, guest, stop } = table();
		const startedAt = room.tick(0);
		expect(host.turnSeq).toBe(0);
		expect(host.turnEndsAt).toBe(startedAt + TURN_LIMIT_MS);

		await guest.holdTurn(0, 12_000);
		expect(host.turnHeldMs).toBe(12_000);
		expect(guest.turnHeldMs).toBe(12_000);
		expect(host.turnEndsAt).toBe(startedAt + TURN_LIMIT_MS + 12_000);
		expect(guest.yieldReadyAt).toBe(startedAt + TURN_LIMIT_MS + 12_000);

		const actor = host.actor?.id === HOST ? host : guest;
		const [a] = findPair(actor);
		await actor.flip(a);
		expect(host.turnHeldMs).toBe(0);
		expect(host.turnSeq).toBeGreaterThan(0);
		stop();
	});

	it('`dropPlayer` доступний лише через 10 секунд (`AWAY_WAIT_MS`) і переводить чергу на іншого гравця', async () => {
		const { room, host, guest, stop } = table();
		expect(host.actor?.id).toBe(HOST);

		await guest.dropPlayer(HOST, room.tick(AWAY_WAIT_MS - 1));
		expect(host.left).toEqual([]);
		expect(host.actor?.id).toBe(HOST);

		await guest.dropPlayer(HOST, room.tick(AWAY_WAIT_MS));
		expect(host.left).toEqual([HOST]);
		expect(guest.left).toEqual([HOST]);
		expect(guest.actor?.id).toBe(GUEST);
		stop();
	});

	it('`endAwayMatch` через 10 секунд завершує партію достроково з фіксацією `endedBy`', async () => {
		const { room, host, guest, stop } = table();
		expect(host.actor?.id).toBe(HOST);

		await guest.endAwayMatch(HOST, room.tick(AWAY_WAIT_MS - 1));
		expect(host.over).toBe(false);

		await guest.endAwayMatch(HOST, room.tick(AWAY_WAIT_MS));
		expect(host.over).toBe(true);
		expect(guest.over).toBe(true);
		expect(host.endedBy).toBe(GUEST);
		stop();
	});
});
