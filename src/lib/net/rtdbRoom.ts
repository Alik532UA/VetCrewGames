import { isDenied } from './denied';
import { connect, serverNow, serverTime } from './firebase';
import { logService } from '#lib/services/logService.svelte.ts';
import { forgetOwnRoom, pruneOwnRooms, rememberOwnRoom } from './ownRooms';
import type { Member, MemberPatch, Move, RoomEntry, RoomInfo, RoomTransport } from './roomTypes';
import { infoFromDb, membersFromDb, moveKey, rosterToRecord, snapshotFromDb } from './roomShape';

/**
 * Кімната в Realtime Database — та сама, що `LocalRoom`, тільки справжня.
 *
 * Форма даних:
 *
 * ```
 * rooms/{code}/info           { gameId, rulesVersion, seed, status, hostUid, config, createdAt, … }
 * rooms/{code}/members/{uid}  { name, role, order, … }
 * rooms/{code}/moves/{seq}    { seq, by, type, at, payload }
 * ```
 * Повний перелік полів — у типах `RoomInfo` і `Member` (`net/roomTypes.ts`), а не
 * тут: копія розходилася з ними (аудит 2026-09-25 — стояло вісім полів із шістнадцяти).
 * Індекс власних кімнат і прибирання за собою — окремо, у `net/ownRooms.ts`.
 *
 * **Склад НЕ прибирається при обриві звʼязку.** Присутність — окрема гілка й
 * окремий модуль (`net/presence.ts`), і саме вона гасне сама. Роздача залежить
 * від складу, тож прибрати учасника означало б перероздати дошку посеред партії.
 *
 * **`at` і `startedAt` ставить СЕРВЕР.** На цих двох позначках стоїть межа
 * очікування чужого ходу (`controllers/turnLimit.ts`), і правило бази не дає
 * записати час поза вікном навколо серверного. Інакше гравець оголошував би чужий
 * хід простроченим коли завгодно й забирав чергу.
 */

/**
 * КОД — ЦИФРАМИ, і це рішення автора з видимою ціною.
 *
 * Було `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` × 5 — тридцять три мільйони варіантів,
 * без 0/O і 1/I, бо їх диктують із помилками. Цифри знімають плутанину літер
 * повністю (диктувати «чотири два» неможливо неправильно) і дають цифрову
 * клавіатуру на телефоні замість повної.
 */
const DIGITS = '0123456789';

/**
 * Публічна кімната — ДВА розряди, і це не стеля, а початок.
 *
 * Дві цифри — сто варіантів. Мало, і навмисно: код публічної кімнати не є
 * секретом (вона й так у переліку), тож єдина його задача — легко диктуватися.
 * Коли сотні не хватає, розряд додається сам (див. `createRoom`).
 */
const PUBLIC_CODE_LENGTH = 2;

/** Доки ростити розряд публічного коду. Чотири цифри — десять тисяч кімнат. */
const PUBLIC_CODE_MAX = 4;

/**
 * Приватна кімната — пʼять цифр, і ослаблення тут НАЗВАНЕ.
 *
 * Код приватної кімнати і є її пароль: у переліку її немає, зайти можна лише
 * знаючи код. Пʼять цифр — сто тисяч варіантів проти тридцяти трьох мільйонів у
 * попередніх пʼяти символах алфавіту, тобто в 335 разів слабше, і перебрати
 * стотисячний простір скриптом реально.
 *
 * Автор обрав це свідомо, з міркуванням «кімната живе хвилини, а не дні»: щоб
 * перебір щось дав, він мусить влучити у ВІКНО життя конкретної кімнати. Це
 * вікно тепер ширше, ніж записано в рішенні, і це названо (аудит 2026-09-26):
 * порожня кімната НЕ зникає разом із вкладкою господаря (домовленість
 * `holdRoom` прибрано 2026-09-24, бо перезавантаження вбивало кімнату), тож
 * покинута живе до шести годин тиші плюс доби прибиральника, а найдовше — дві
 * доби віку (`scripts/sweep-plan.mjs`). І в розпочату вікторину новачок
 * заходить гравцем, а не глядачем; глядачем — лише в «Знайди пару».
 *
 * Якщо колись знадобиться міцніше — рости має саме це число, і нічого більше:
 * решта коду довжини не знає.
 */
const PRIVATE_CODE_LENGTH = 5;

export const makeCode = (random: () => number, length: number): string =>
	Array.from({ length }, () => DIGITS[Math.floor(random() * DIGITS.length)]).join('');

/**
 * Скільком спробам дати кожен розряд, перш ніж додати наступний.
 *
 * Дванадцять, а не пʼять: на двох розрядах простір малий, і промах тут
 * нормальний, а не сигнал. При шістдесяти зайнятих зі ста ймовірність дванадцяти
 * промахів підряд — близько 0,2%, тобто розряд додається лише коли простір
 * справді майже вичерпано, а не через невдачу.
 */
const CODE_TRIES = 12;

export interface NewRoom {
	gameId: string;
	rulesVersion: number;
	seed: number;
	config: Record<string, number>;
	/** Імʼя господаря: він одразу й перший учасник. */
	name: string;
	/** Прапор господаря. Порожній рядок — без прапора. */
	country?: string;
	/** Аватар господаря — рядок `значок:колір`. Порожній рядок — типовий. */
	avatar?: string;
	/**
	 * Чи починати партію самій, коли зібралися гравці.
	 *
	 * Задається ПРИ СТВОРЕННІ, бо різні дороги в кімнату хочуть різного:
	 * «швидка гра» зводить незнайомців і мусить починатися сама, а кімнату,
	 * створену руками, автор відкриває для когось конкретного й починає тоді,
	 * коли вирішить сам.
	 */
	autoStart?: boolean;
	/**
	 * Кімната поза переліком — і від цього залежить ДОВЖИНА коду.
	 *
	 * Не косметика: у публічної кімнати код не секрет (вона й так у списку), тож
	 * він короткий і легко диктується. У приватної код І Є пароль, тож він довший
	 * — див. `PRIVATE_CODE_LENGTH`, де названо й ослаблення цифрового простору.
	 *
	 * Сам факт публікації в `lobby` робить СТОРІНКА окремим викликом: сюда
	 * приходить лише намір, бо від нього залежить код.
	 */
	isPrivate?: boolean;
	/** Малий екран господаря (`Member.compact`) — аргументом, як і в `RoomEntry`. */
	compact?: boolean;
	random?: () => number;
}

/**
 * Створити кімнату. Повертає код, який кажуть уголос.
 *
 * **Спершу ЧИТАННЯ, і це не про race, а про правду в повідомленні.** Перша
 * версія одразу пробувала записати, а відмову трактувала як «код зайнятий» — і
 * поки правила бази не викладені, кожна спроба давала «спробуйте ще раз» на
 * проблему, яку жодне «ще раз» не виправить. Виміряно на живому екрані: пʼять
 * спроб і безглузда порада.
 *
 * Тепер відмова в ЧИТАННІ означає «правила не пускають» і так і називається, а
 * створення-лише-раз лишається там, де воно справді потрібне: як захист від
 * рідкісного збігу двох кодів.
 */
export async function createRoom(options: NewRoom): Promise<string> {
	const { uid, db, auth } = await connect();
	const { get, ref, set, serverTimestamp } = await import('firebase/database');
	const random = options.random ?? Math.random;

	// Спершу прибираємо СВОЄ покинуте: вивільнений код одразу вертається в обіг.
	await pruneOwnRooms();

	/*
	 * РОЗРЯД РОСТЕ САМ, коли простір вичерпано.
	 *
	 * Приватна кімната росту не потребує: сто тисяч варіантів не заповнить ніхто,
	 * тож у неї межі збігаються й зовнішній цикл робить один прохід.
	 *
	 * Публічна починає з двох цифр — сотні. Це усвідомлено мало: код тут не
	 * секрет, а зручність, і сотні кімнат одночасно в грі такого розміру не буває.
	 * Коли таки трапиться, розряд додається, і НІЩО про це не мовчить: у журнал
	 * ідеться запис (NO-SILENT-CAPS), бо це рідка подія, за якою видно, що гра
	 * виросла.
	 */
	const from = options.isPrivate ? PRIVATE_CODE_LENGTH : PUBLIC_CODE_LENGTH;
	const to = options.isPrivate ? PRIVATE_CODE_LENGTH : PUBLIC_CODE_MAX;

	/** Остання відмова правил — щоб вичерпаний цикл назвав причину, а не наслідок. */
	let lastDenial: unknown = null;

	for (let length = from; length <= to; length++) {
		if (length > from) {
			logService.info('network', `room codes grew to ${length} digits`);
		}
		for (let attempt = 0; attempt < CODE_TRIES; attempt++) {
			const code = makeCode(random, length);

			let taken: boolean;
			try {
				taken = (await get(ref(db, `rooms/${code}/info`))).exists();
			} catch (error) {
				// Читати не дають — далі пробувати нема сенсу: те саме буде з будь-яким
				// кодом. Найчастіша причина — правила ще не викладені в консоль.
				throw new Error('rules-missing', { cause: error });
			}
			if (taken) continue;

			// Позначка — серверна: у записі це ще не число, а заявка сервера на час.
			const info: Omit<RoomInfo, 'createdAt'> & { createdAt: object } = {
				gameId: options.gameId,
				rulesVersion: options.rulesVersion,
				seed: options.seed,
				status: 'lobby',
				hostUid: uid,
				config: options.config,
				// `?? false` явно: відсутнє поле правило прийме, але тоді режим кімнати
				// читався б із відсутності, а не з рішення.
				autoStart: options.autoStart ?? false,
				// Публічність — у кімнаті, а не на сторінці: її мусить знати й той, хто
				// стане господарем після перехоплення (`RoomInfo.listed`).
				listed: !options.isPrivate,
				createdAt: serverTimestamp()
			};

			try {
				await set(ref(db, `rooms/${code}/info`), info);
			} catch (error) {
				/*
				 * ГЛУХИЙ `catch` ТУТ КОШТУВАВ ЦІЛОГО РЕЖИМУ, і ось як саме.
				 *
				 * Задум був вузький: «хтось зайняв цей код між читанням і записом,
				 * беремо наступний» — від цього й стоїть правило «лише створити».
				 * Але `catch` без розбору ковтав ЛЮБУ відмову запису. Коли запис
				 * падав завжди (а він падав: у ключах `config` стояла точка, яку RTDB
				 * не приймає), цикл щиро вважав зайнятими всі коди, доростав до
				 * чотирьох цифр і кидав `room-code-taken`. На екрані з'являлося
				 * «Не вдалося зайти в кімнату. Спробуйте ще раз» — порада, якої
				 * жодне «ще раз» не виконає.
				 *
				 * Тобто помилка називала СЛІДСТВО і ховала причину. Той самий клас,
				 * що вже виправляли вище для читання, тільки на записі.
				 *
				 * Тепер відмова розбирається. Відсутність `permission_denied`
				 * означає, що інший код не допоможе — SDK відкидає такий запис ще до
				 * мережі, — тож помилка йде далі негайно.
				 */
				if (!isDenied(error)) throw error;

				/*
				 * Відмова правил. Це або справді зайнятий код, або невалідний вміст —
				 * і повідомлення бази їх не розрізняє. Тому пробуємо далі, але
				 * ПРИЧИНУ тримаємо: якщо не лишиться спроб, її назве помилка нижче,
				 * а не загальне «код зайнятий».
				 */
				lastDenial = error;
				continue;
			}

			await set(ref(db, `rooms/${code}/members/${uid}`), {
				name: options.name,
				role: 'player',
				order: 1,
				// Поле або є, або його немає зовсім: `undefined` у `set()` кидає, а
				// порожній рядок не пройшов би `.validate` (рівно дві літери).
				...(options.country ? { country: options.country } : {}),
				...(options.avatar ? { avatar: options.avatar } : {}),
				...(options.compact ? { compact: true } : {}),
				// Акаунт (`Member.account`): лише хто ввійшов не анонімно — інакше поля немає.
				...(auth.currentUser?.isAnonymous === false ? { account: true } : {})
			});

			// Запис в індекс — ПІСЛЯ кімнати, і він не кидає: див. `ownRooms.ts`.
			await rememberOwnRoom(code);

			return code;
		}
	}

	/*
	 * Вичерпано всі коди на всіх розрядах. Якщо база хоч раз відмовила — причина
	 * їде разом із помилкою: без цього «код зайнятий» звучало б як правда навіть
	 * тоді, коли жоден код не був зайнятий, а відмовляв вміст.
	 */
	throw new Error('room-code-taken', lastDenial ? { cause: lastDenial } : undefined);
}

/**
 * Скільки учасників (гравців і глядачів разом) уміщає кімната. Те саме число, що
 * `order <= 12` у правилі бази, — звіряє їх `rtdbRoom.test.ts`.
 */
export const ROOM_CAPACITY = 12;

/**
 * Зайти в кімнату — або повернутися в неї.
 *
 * `role` без значення означає «лишити як було» (`RoomEntry.role`). Роль міняється
 * лише тоді, коли її справді натиснули, — і тоді вже `updateMe`, а не новий вхід.
 */
export async function joinRoom(code: string, entry: RoomEntry): Promise<void> {
	const { name, role, country, avatar, newcomer = 'player', compact } = entry;
	const { uid, db, auth } = await connect();
	const { get, ref, set } = await import('firebase/database');

	const snapshot = await get(ref(db, `rooms/${code}/members`));
	const existing = (snapshot.val() ?? {}) as Record<string, Member>;
	// Повна кімната — названа причина. Доти тринадцятого відкидало правило `order`,
	// і людина чула «правила бази — різних версій» (аудит 2026-09-24).
	if (!existing[uid] && Object.keys(existing).length >= ROOM_CAPACITY) {
		throw new Error('room-full');
	}
	// Свій порядок не переписуємо з тієї самої причини: черга рахується зі складу.
	const order = existing[uid]?.order ?? Object.keys(existing).length + 1;

	await set(ref(db, `rooms/${code}/members/${uid}`), {
		name,
		/*
		 * НОВАЧОК — у тій ролі, яку йому дає ГРА. У розпочату партію «Знайди пару»
		 * він заходить глядачем: доти він ставав гравцем, склад змінювався, і дошку
		 * перероздавали всім посеред партії — зібрані пари зникали (аудит
		 * 2026-09-23). Той, хто вже в складі, лишається в своїй ролі.
		 */
		role: role ?? existing[uid]?.role ?? newcomer,
		order,
		/*
		 * Своя країна ПЕРЕЗАПИСУЄТЬСЯ, а не лишається як була.
		 *
		 * Інакше, ніж `order` і `role`: ті визначають роздачу й черга, тож їх
		 * повторний вхід не торкається. Прапор — підпис, і людина могла
		 * змінити його у формі саме перед тим, як вернутися в кімнату.
		 *
		 * Те саме й аватар: він теж підпис, і теж міняється між заходами.
		 */
		...(country ? { country } : {}),
		...(avatar ? { avatar } : {}),
		// Малий екран — теж підпис пристрою, і теж переписується на кожному вході:
		// за ним старт «Знайди пару» вибирає спільну сітку (`Member.compact`).
		...(compact ? { compact: true } : {}),
		// Акаунт — теж на кожному вході: людина могла ввійти чи вийти між заходами.
		...(auth.currentUser?.isAnonymous === false ? { account: true } : {})
	});

	/*
	 * ПІСЛЯ входу, а не до нього.
	 *
	 * Запис в індекс означає «я в цій кімнаті», і поки вхід не вдався, це
	 * неправда: рядок «продовжити партію» вів би туди, куди мене не пустили.
	 * Порядок тут зворотний до `onDisconnect` у `lobby.ts` — і причина інша:
	 * там домовленість про ПРИБИРАННЯ, і вона мусить існувати раніше за запис.
	 *
	 * Сам виклик не кидає (див. `rememberOwnRoom`), тож невдача індексу не
	 * скасовує входу в кімнату.
	 */
	await rememberOwnRoom(code);
}

/**
 * ЗМІНИТИ СВІЙ РЯДОК СКЛАДУ — роль чи аватарку — не заходячи знову (шостий аудит,
 * A3). Доти для цього кликали `joinRoom`: читання всього складу, повний запис рядка,
 * а імʼя й прапор обчислювались заново — зміна плитки в лобі могла й перейменувати.
 * Рядка немає (прибрали) — запис відкидає правило: без імені рядок не складається.
 */
export async function updateMe(code: string, patch: MemberPatch): Promise<void> {
	const { uid, db } = await connect();
	const { ref, update } = await import('firebase/database');
	await update(ref(db, `rooms/${code}/members/${uid}`), {
		...(patch.role ? { role: patch.role } : {}),
		...(patch.avatar !== undefined ? { avatar: patch.avatar } : {})
	});
}

/**
 * Знести кімнату. Дозволено лише господареві — правилом, а не домовленістю.
 *
 * Кличеться, коли господар іде зі скінченої партії: інакше кімнати
 * накопичувалися б назавжди. Покинута кімната важить близько кілобайта, тож це
 * не про місце — про те, щоб код можна було видати комусь іще.
 */
export async function closeRoom(code: string): Promise<void> {
	const { db } = await connect();
	const { ref, remove } = await import('firebase/database');
	await remove(ref(db, `rooms/${code}`));
	await forgetOwnRoom(code);
}

/**
 * СТЕЖИТИ ЗА ОДНИМ ВУЗЛОМ `info` — для сповіщення «вас чекають у грі».
 *
 * Не транспорт кімнати: транспорт тягне журнал ходів і склад, тобто все, що
 * потрібно партії. Тут потрібне рівно одне — чи партія ще йде й чи кімната жива.
 * Підписка на `info` коштує один вузол і оживає лише на його зміни.
 *
 * `null` у колбеку означає, що кімнати більше немає.
 */
export async function watchRoomInfo(
	code: string,
	onInfo: (info: RoomInfo | null) => void
): Promise<() => void> {
	const { db } = await connect();
	const { onValue, ref } = await import('firebase/database');
	return onValue(
		ref(db, `rooms/${code}/info`),
		(snapshot) => onInfo(snapshot.exists() ? infoFromDb(snapshot.val()) : null),
		// Читати не дають — для смуги це те саме, що «кімнати немає»: кликати нікуди.
		(error) => {
			logService.warn('network', 'room info listener cancelled', { code, reason: String(error) });
			onInfo(null);
		}
	);
}

/** Чи є така кімната і чи та сама в неї гра. */
export async function peekRoom(code: string): Promise<RoomInfo | null> {
	const { db } = await connect();
	const { get, ref } = await import('firebase/database');
	const snapshot = await get(ref(db, `rooms/${code}/info`));
	return snapshot.exists() ? infoFromDb(snapshot.val()) : null;
}

/**
 * СКЛАД КІМНАТИ ДО ВХОДУ — для вікна «вас запросили» (рішення автора 2026-09-26):
 * чи я вже серед учасників (тоді заходжу сам) і які аватарки зайняті. `null` —
 * складу немає, тобто й кімнати. Читати склад до входу правила дозволяють: саме так
 * його читає `joinRoom`.
 */
export async function peekMembers(code: string): Promise<Member[] | null> {
	const { db } = await connect();
	const { get, ref } = await import('firebase/database');
	const snapshot = await get(ref(db, `rooms/${code}/members`));
	return snapshot.exists() ? membersFromDb(snapshot.val()) : null;
}

/** Транспорт кімнати — рівно те, що описує `RoomTransport`. */
export async function roomTransport(code: string): Promise<RoomTransport> {
	const { db } = await connect();
	// Транспорт віддається, коли зсув серверного часу вже відомий: інакше перші такти
	// кімнати — межа чужого ходу, дедлайни раундів — ішли б годинником пристрою.
	await serverTime();
	const { onValue, ref, remove, serverTimestamp, set, update } = await import('firebase/database');
	const room = ref(db, `rooms/${code}`);

	return {
		code,
		/*
		 * СЕРВЕРНИЙ ЧАС — той самий, що й поза кімнатою (`net/firebase.ts`). Доти
		 * транспорт слухав `.info/serverTimeOffset` удруге, окремою підпискою, і два
		 * годинники одного застосунку могли розійтися (аудит 2026-09-26).
		 */
		now: serverNow,

		watch(onSnapshot, onGone) {
			/*
			 * ВІДПИСКА — ТЕ, ЩО ПОВЕРНУВ `onValue` (аудит 2026-09-26). Тут стояло
			 * `off(room, 'value', handler)` з поверненим значенням у ролі `handler`, а
			 * `off` знімає лише ТОЙ САМИЙ колбек, що був переданий: не знімалося
			 * нічого, і кожна відвідана кімната тягла свій журнал до кінця вкладки.
			 */
			return onValue(
				room,
				(snapshot) => {
					// Кімнати більше немає — сказати про це, а не лишити гостей перед
					// дошкою, яка вже ні до чого. Форма з бази — у `roomShape.ts`.
					const next = snapshotFromDb(snapshot.val());
					if (next) onSnapshot(next);
					else onGone?.('closed');
				},
				(error) => {
					logService.error('network', 'room listener cancelled', { code, reason: String(error) });
					onGone?.('lost');
				}
			);
		},

		async takeLead(move: Move) {
			try {
				// Один запис на два шляхи: правило `lead` читає `info/hostUid` ПІСЛЯ
				// запису, тож окремо хід не пройшов би, а окремо господар — теж.
				// `leadSeq` — вказівник для правила: `hostUid` міняється лише разом із
				// ходом `lead`, і саме тим, на який він указує (аудит 2026-09-24).
				const key = moveKey(move.seq);
				await update(ref(db, `rooms/${code}`), {
					'info/hostUid': move.by,
					'info/leadSeq': key,
					[`moves/${key}`]: { ...move, at: serverTimestamp() }
				});
				return true;
			} catch (error) {
				if (!isDenied(error)) throw error;
				return false;
			}
		},

		async append(move: Move) {
			try {
				// Ключ із нулями попереду: RTDB упорядковує рядки лексикографічно, і при
				// однаковій довжині це те саме, що за числом. Без вирівнювання «10» став
				// би між «1» і «2».
				//
				// `at` ставить СЕРВЕР, і правило бази вимагає, щоб позначка лягла у вікно
				// навколо серверного часу. Тому межу очікування ходу неможливо обійти
				// підробленим числом: без цього гравець оголошував би чужий хід
				// простроченим коли завгодно.
				await set(ref(db, `rooms/${code}/moves/${moveKey(move.seq)}`), {
					...move,
					at: serverTimestamp()
				});
				return true;
			} catch (error) {
				/*
				 * `false` лише на ВІДМОВУ ПРАВИЛ — тобто «номер уже зайнятий». Решту
				 * кидаємо далі, і це виправлення справжнього дефекту: перша версія
				 * ковтала будь-яку помилку, і хід із порожнім полем (`set()` на
				 * `undefined` кидає) зникав безслідно. Дошка чекала на перегортання,
				 * якого не буде, і жодного слова ні в консолі, ні в логах.
				 */
				if (!isDenied(error)) throw error;
				return false;
			}
		},

		async setStatus(status, roster, config) {
			/*
			 * Початок партії — ОДИН запис, скільки б полів він не зачіпав: статус,
			 * `startedAt`, відлік, вказівник ведення, склад, розкладка й журнал лобі.
			 *
			 * `startedAt` — те, від чого рахується очікування першого ходу. Двома
			 * записами існувала б мить, у яку партія вже `playing`, а межі очікування
			 * ще немає, — і суперник, який зник саме тоді, тримав би першу чергу
			 * назавжди.
			 */
			if (status === 'playing') {
				/*
				 * `countdownAt: null` тим самим записом — щоб не лишалося поля, яке вже
				 * ні про що. Стале число читалося б як «відлік іде» щоразу, коли хтось
				 * повернеться в кімнату після партії.
				 */
				// Склад — тим самим записом: партія без нього роздавала б дошку за тими,
				// хто встиг зайти чи вийти в проміжку (`RoomInfo.roster`).
				/*
				 * І ЖУРНАЛ ЛОБІ СТИРАЄТЬСЯ ТИМ САМИМ ЗАПИСОМ (аудит 2026-09-26, A2). Правило
				 * `status` пускає в партію лише з порожнім журналом: доти все, що лежало в
				 * лобі, перепрогін рахував першими ходами партії. У лобі там бувають лише
				 * ходи `lead` (ведення підхопили), і разом із ними гасне вказівник на них —
				 * `leadSeq` указував би на хід, якого вже немає.
				 *
				 * Дубль старту (партія вже йде) правило відкидає ЦІЛКОМ: журнал посеред
				 * партії стирає лише реванш — із новим зерном.
				 */
				await update(ref(db, `rooms/${code}`), {
					'info/status': status,
					'info/startedAt': serverTimestamp(),
					'info/countdownAt': null,
					'info/leadSeq': null,
					...(roster ? { 'info/roster': rosterToRecord(roster) } : {}),
					// Розкладка, яку вибрав старт, — тим самим записом, що й роздача.
					...(config ? { 'info/config': config } : {}),
					moves: null
				});
				return;
			}
			// Будь-яка зміна статусу гасить відлік: він означає «от-от почнеться», а
			// кінець партії — інша подія. Той самий контракт, що в `LocalRoom`.
			await update(ref(db, `rooms/${code}/info`), { status, countdownAt: null });
		},

		async setAutoStart(on: boolean) {
			/*
			 * ОДНИМ записом, і `countdownAt: null` тут обовʼязковий.
			 *
			 * Двома записами існувала б мить, коли режим уже «підтвердження», а
			 * позначка відліку ще лежить, — і таймер господаря встиг би почати
			 * партію, яку щойно скасували.
			 */
			await update(ref(db, `rooms/${code}/info`), { autoStart: on, countdownAt: null });
		},

		async setConfig(config: Record<string, number>) {
			/*
			 * `set`, а не `update`, і саме на гілку `config`.
			 *
			 * Набір ігор — це ВСЕ, що там лежить, тож `update` лишав би прапорці
			 * вимкнених ігор із попереднього набору: вимкнена гра зникала б не як
			 * `0`, а як «ключ, якого не переписали». Читач цього не відрізнить.
			 *
			 * Правило доступу тут те саме, що на решту `info`: пише лише господар
			 * (`.write` на `info` вище в `database.rules.json`). Окремого дозволу
			 * не додано, і `.validate` на `config/$key` лишився той самий — число.
			 */
			await set(ref(db, `rooms/${code}/info/config`), config);
		},

		async touch() {
			// Позначку ставить СЕРВЕР: правило вимагає час у вікні пʼяти секунд, тож
			// клієнтське число сюди просто не запишеться.
			try {
				await set(ref(db, `rooms/${code}/info/aliveAt`), serverTimestamp());
			} catch (error) {
				// Не кидаємо: це довідка про кімнату, а не хід. Найгірший наслідок —
				// кімната зайвий раз повисить у списку «продовжити».
				logService.warn('network', 'room heartbeat skipped', { code, reason: String(error) });
			}
		},

		async removeMember(uid: string) {
			/*
			 * Саме `remove`, а не запис `null` у поле: прибирається ВЕСЬ рядок
			 * учасника, і правило дозволяє господареві рівно це — видалення, не зміну.
			 */
			await remove(ref(db, `rooms/${code}/members/${uid}`));
		},

		async setCountdown(active: boolean) {
			// `null` — це видалення поля; правило `.validate` на видалення не діє, тож
			// скасування дозволене тим самим правом, що й увімкнення.
			await set(ref(db, `rooms/${code}/info/countdownAt`), active ? serverTimestamp() : null);
		},

		async restart(seed, roster, config) {
			/*
			 * `update` кількома шляхами — саме щоб проміжку не було.
			 *
			 * Стерти журнал і поставити нове зерно двома записами означало б мить, у
			 * яку колода вже нова, а ходи ще старі: усі програли б чужу партію на
			 * новій дошці. Правило дозволяє господареві і зміну `info`, і знесення
			 * всього журналу — окремі ходи в ньому лишаються незмінними назавжди.
			 *
			 * НОВА ПАРТІЯ — НОВИЙ `startedAt`, і тим самим записом. Доти тут писалися
			 * лише зерно й журнал, а позначка початку лишалася від ПЕРШОЇ партії. Від неї
			 * рахується очікування першого ходу (`turnLimit.ts`), тож після партії,
			 * довшої за межу, «Зіграти ще» віддавало дошку, на якій суперник МИТТЄВО
			 * міг забрати чергу або завершити партію. Тести цього не бачили: підставний
			 * транспорт позначку оновлював, тобто був правильнішим за справжній.
			 * `status` і `countdownAt` — з тієї самої причини: контракт один на обидві
			 * реалізації (`LocalRoom.restart`).
			 *
			 * І НОВИЙ СКЛАД: реванш грають ті, хто в кімнаті зараз. Правило пускає склад
			 * лише разом із порожнім журналом — тобто саме тут, в одному записі з
			 * `moves: null`.
			 */
			await update(ref(db, `rooms/${code}`), {
				'info/seed': seed,
				'info/status': 'playing',
				'info/startedAt': serverTimestamp(),
				'info/countdownAt': null,
				// Переїзд, оголошений після попередньої партії, до реваншу не стосується:
				// доти кнопка «перейти» висіла й над новою партією (аудит 2026-09-26).
				'info/nextCode': null,
				// Вказівник на хід `lead` гасне разом зі стертим журналом (A2).
				'info/leadSeq': null,
				'info/roster': rosterToRecord(roster),
				...(config ? { 'info/config': config } : {}),
				moves: null
			});
		}
	};
}

/**
 * ОГОЛОСИТИ ПЕРЕЇЗД: у кімнаті `code` тепер лежить код кімнати `nextCode`.
 *
 * Прохання автора: «господар створює кімнату іншої гри, а решті в старій кімнаті
 * зʼявляється кнопка „перейти“ з її кодом». Без цього після фіналу група
 * розсипається — кожен опиняється в переліку кімнат і шукає одне одного заново.
 *
 * ## Чому окрема функція, а не метод транспорту
 *
 * Транспорт — це «моя кімната»: підписка, ходи, стан. А тут запис у ЧУЖУ кімнату:
 * нову створює сторінка іншої гри, і саме вона мусить сказати старій, куди йти.
 * Метод у транспорті означав би або другий транспорт на час одного запису, або
 * поле «а ще ця кімната» — обидва гірші за одну функцію з двома кодами.
 *
 * Прав це не додає: пише господар — або той, у кого ведення щойно перехопили
 * (`from` ходу `lead` під `leadSeq`, правило `nextCode`): господар, що натиснув
 * «зіграти в іншу гру», зі старої кімнати виходить, і ведення могли забрати, поки
 * він заповнював форму. Не кидає, бо переїзд — зручність: партія, яка щойно
 * скінчилася, не повинна ламатися через невдалий запис довідки.
 */
export async function announceNext(code: string, nextCode: string | null): Promise<void> {
	try {
		const { db } = await connect();
		const { ref, set } = await import('firebase/database');
		await set(ref(db, `rooms/${code}/info/nextCode`), nextCode);
	} catch (error) {
		logService.warn('network', 'next room not announced', { code, reason: String(error) });
	}
}
