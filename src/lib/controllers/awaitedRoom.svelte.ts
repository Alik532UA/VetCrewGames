import { logService } from '#lib/services/logService.svelte.ts';
import { hasSession, rememberSession } from '#lib/services/accountFlag.ts';
import type { OwnRoom } from '#lib/net/ownRooms.ts';
import { roomsAwaitingMe } from '#lib/utils/awaitedRoom.ts';
import { chunkMissing, reloadOnce } from '#lib/utils/staleBuild.ts';

/** Так Firebase Auth називає свою базу в IndexedDB — там лежить відновлювана сесія. */
const FIREBASE_AUTH_STORE = 'firebaseLocalStorageDb';

/**
 * ЧИ МОЖУТЬ У ЦЬОГО БРАУЗЕРА ВЗАГАЛІ БУТИ КІМНАТИ — без жодного запиту в мережу.
 *
 * Браузер, що ніколи не під'єднувався до бази, кімнат не має, і питати про них
 * означало б зареєструвати його анонімом (`services/accountFlag.ts`, чому це
 * дорого). Позначку ставить `connect()`; ЗАПАСНА ознака — база сесії Firebase в
 * IndexedDB: вона є в кожного, хто грав онлайн ДО появи позначки, і без неї такий
 * гравець один раз не побачив би смуги над кімнатою, де на нього чекають.
 *
 * `indexedDB.databases()` є не всюди — де нема, відповідь «ні»: це довідка, і
 * наступне ж під'єднання поставить позначку.
 */
async function mayHaveRooms(): Promise<boolean> {
	if (hasSession()) return true;
	if (typeof globalThis.indexedDB?.databases !== 'function') return false;
	try {
		const stores = await globalThis.indexedDB.databases();
		if (!stores.some((store) => store.name === FIREBASE_AUTH_STORE)) return false;
		rememberSession();
		return true;
	} catch (error) {
		logService.warn('network', 'session store not listed', { reason: String(error) });
		return false;
	}
}

/**
 * «ВАС ЧЕКАЮТЬ У ГРІ» — стан сповіщення, яке живе поза сторінкою партії.
 *
 * ## Задача
 *
 * Гравець вийшов зі сторінки посеред партії. Решта бачить «немає зв'язку» й не
 * знає, чи він вернеться. Він сам не знає, що на нього чекають, — код кімнати жив
 * лише в адресі, а адреса пішла разом зі сторінкою. Автор попросив рівно те, чого
 * бракувало: сповіщення з двома відповідями, «повернутися» й «вийти з кімнати».
 *
 * Друга відповідь важливіша за першу: вона робить ситуацію ПРОЗОРОЮ. Доти вихід
 * назовсім і обрив зв'язку виглядали однаково, і решта мусила вгадувати.
 *
 * ## Як стежимо — і чому саме так
 *
 * Два кроки, і кожен відповідає на своє питання.
 *
 *  1. ЗНАЙТИ — один запит до приватного індексу `myRooms/{uid}` (`listOwnRooms`).
 *     Робиться на вході в застосунок і після того, як людина пішла зі сторінки
 *     онлайну: саме тоді кімната, у якій на неї чекають, і з'являється. Опитувати
 *     індекс постійно означало б платити за відповідь, яка майже завжди та сама.
 *  2. СТЕЖИТИ — жива підписка на ОДИН вузол `rooms/{code}/info`, і лише поки
 *     сповіщення видно. Тобто точність там, де вона потрібна: партія скінчилася
 *     або кімната опустіла — сповіщення гасне саме, без опитувань.
 *
 * Постійної підписки, поки людина ходить по меню, тут навмисно немає: вона
 * платила б трафіком за зміни кімнати, які нікого в цю мить не цікавлять.
 */
export class AwaitedRoom {
	/** Кімната, у якій на мене чекають. `null` — сповіщення немає. */
	room = $state<OwnRoom | null>(null);
	/** Поки триває вихід — кнопки не приймають повторних натисків. */
	busy = $state(false);

	#stopWatch: (() => void) | null = null;

	/**
	 * ПОКОЛІННЯ ВІДПОВІДІ: кожна нова скасовує всі попередні.
	 *
	 * Тут усе їде через `await` — два динамічні імпорти, читання індексу, запит
	 * присутності, вхід у базу. Тобто між «почали відповідати» й «записали
	 * відповідь» встигає статися що завгодно: людина натиснула «вийти з
	 * кімнати», сторінка викликала `refresh()` вдруге, смугу закрили. Лічильник
	 * дає кожній спробі власний номер, і той, кого випередили, мовчки виходить
	 * замість писати застарілу відповідь поверх свіжої.
	 */
	#epoch = 0;

	/**
	 * Перечитати свої кімнати й вибрати ту, що чекає.
	 *
	 * НЕ КИДАЄ: це довідка. Її відсутність лишає екран таким, яким він був — а
	 * виняток звідси зламав би сторінку, до якої сповіщення не має стосунку.
	 */
	async refresh(now?: number): Promise<void> {
		// Номер береться ДО першого `await`: усе, що зараз у дорозі, з цієї миті
		// застаріле й писати вже не має права.
		const epoch = ++this.#epoch;
		try {
			if (!(await mayHaveRooms())) {
				if (epoch !== this.#epoch) return;
				this.room = null;
				this.#drop();
				return;
			}

			const [{ listOwnRooms }, { othersPresent }, { serverTime }] = await Promise.all([
				import('#lib/net/ownRooms.ts'),
				import('#lib/net/presence.ts'),
				import('#lib/net/firebase.ts')
			]);
			const rooms = await listOwnRooms();
			/*
			 * Серверним часом, і ПІСЛЯ під’єднання: `aliveAt` — серверна позначка, а зсув
			 * приходить із рукостискання (`net/firebase.ts`, `serverTime`). Доти «зараз»
			 * бралося ДО під’єднання — на вході в застосунок це завжди був годинник
			 * пристрою (аудит 2026-09-26).
			 */
			const moment = now ?? (await serverTime());

			/*
			 * ЧЕКАЄ ЛИШЕ ТА КІМНАТА, У ЯКІЙ ХТОСЬ Є. Свіжість (`aliveAt`) цього не
			 * доводить: позначку оновлює кожен, хто в кімнаті сидить, тобто моє власне
			 * серцебиття лишає її свіжою ще дві хвилини після мого виходу. Саме тому
			 * сповіщення й висіло над порожньою кімнатою — скарга автора.
			 *
			 * Присутність питається лише в КАНДИДАТІВ, а їх зазвичай нуль або один:
			 * дешевий відсів іде першим.
			 */
			for (const room of roomsAwaitingMe(rooms, moment)) {
				if ((await othersPresent(room.code)) > 0) {
					if (epoch !== this.#epoch) return;
					this.room = room;
					this.#watch(room.code);
					return;
				}
			}

			if (epoch !== this.#epoch) return;
			this.room = null;
			this.#drop();
		} catch (error) {
			logService.warn('network', 'awaited room not read', { reason: String(error) });
		}
	}

	/**
	 * ПІТИ З КІМНАТИ НАЗОВСІМ. Решта дізнається про це без жодного голосування:
	 * `away` виводиться як «склад мінус присутні», тож рядка немає — і чекати нема
	 * на кого. У «Знайди пару» склад заморожено, тому посеред партії тим самим
	 * записом лягає хід `leave`, і черга того, хто пішов, пропускається
	 * (`net/leave.ts`).
	 */
	async leave(): Promise<void> {
		const room = this.room;
		if (!room || this.busy) return;
		this.busy = true;
		try {
			const { leaveRoom } = await import('#lib/net/leave.ts');
			// І рядок складу, і свій індекс — одним викликом (`net/leave.ts`).
			await leaveRoom(room.code);
			this.#drop();
			this.room = null;
		} catch (error) {
			logService.warn('network', 'room not left', { code: room.code, reason: String(error) });
			// Шматка збірки немає (вкладку відкрито до викладки): повтор не допоможе, а
			// оновлена сторінка покаже ту саму смугу вже з робочою кнопкою (аудит 2026-09-26).
			if (chunkMissing(error)) reloadOnce(window.location.href);
		} finally {
			this.busy = false;
		}
	}

	/** Забути про сповіщення без виходу — коли людина сама зайшла в кімнату. */
	dismiss(): void {
		this.#drop();
		this.room = null;
	}

	/**
	 * ДВІ ПІДПИСКИ, і кожна відповідає на своє питання.
	 *
	 *  * `info` — чи партія ще йде. Скінчилася — смуга не має про що казати;
	 *  * присутність — чи хтось там ще є. Вийшов останній — чекати нікому, і смуга
	 *    мусить згаснути САМА, а не висіти до наступного переходу сторінкою.
	 *
	 * Обидві — по одному вузлу, і живуть лише поки смуга видна.
	 *
	 * ## Чому тут покоління, а не просто `#stopWatch`
	 *
	 * Між викликом і встановленням підписки лежать два динамічні імпорти й вхід у
	 * базу. Доти замикачка присвоювалася в кінці цього шляху — тобто `#drop()`,
	 * що стався ПОСЕРЕДИНІ, не знімав нічого: він бачив `null`, а підписка
	 * приїжджала після нього й лишалася жити назавжди. Той самий клас уже
	 * зловлено в `lobbyFeed.watch()` («ефект міг зникнути, поки йшов імпорт»), і
	 * тут його просто не було зроблено.
	 *
	 * Гірший наслідок — не витік, а ЧУЖИЙ ЗАПИС. Дві підписки на різні кімнати
	 * живуть одночасно, і callback старої кладе `room = null` поверх смуги, яку
	 * щойно поставила нова відповідь. Смуга зникає без причини, і відтворити це
	 * можна лише швидким переходом між сторінками.
	 */
	#watch(code: string): void {
		this.#drop();
		const epoch = this.#epoch;
		const stale = () => epoch !== this.#epoch;

		/** Усе, що вже підписано в цій спробі, — щоб зняти навіть при половині шляху. */
		const stops: Array<() => void> = [];
		const stopAll = () => {
			for (const stop of stops) stop();
			stops.length = 0;
		};

		void (async () => {
			try {
				const [{ watchRoomInfo }, { watchOthers }] = await Promise.all([
					import('#lib/net/rtdbRoom.ts'),
					import('#lib/net/presence.ts')
				]);
				if (stale()) return;

				stops.push(
					await watchRoomInfo(code, (info) => {
						if (stale()) return;
						if (!info || info.status !== 'playing') this.room = null;
					})
				);
				// Перевірка МІЖ підписками, а не лише в кінці: друга коштує ще одного
				// входу в базу, і відкривати її, коли перша вже нікому не потрібна, —
				// це платити за відповідь, яку нема кому читати.
				if (stale()) return stopAll();

				stops.push(
					await watchOthers(code, (others) => {
						if (stale()) return;
						if (others === 0) this.room = null;
					})
				);
				if (stale()) return stopAll();

				this.#stopWatch = stopAll;
			} catch (error) {
				// Знімаємо те, що встигло підписатися: якщо впала друга підписка,
				// перша вже жива, і без цього рядка вона лишилася б назавжди.
				stopAll();
				logService.warn('network', 'awaited room not watched', { code, reason: String(error) });
			}
		})();
	}

	/**
	 * Зняти підписку — і ЗАРАЗОМ скасувати все, що зараз у дорозі.
	 *
	 * Друге робить саме `++`: підписка, яка приїде після цього моменту, побачить
	 * чуже покоління й зніметься сама, а відповідь `refresh()`, яку вже
	 * випередили, не запише нічого.
	 */
	#drop(): void {
		this.#epoch++;
		this.#stopWatch?.();
		this.#stopWatch = null;
	}
}

/** Один на застосунок: сповіщення живе в кореневому layout. */
export const awaitedRoom = new AwaitedRoom();
