import type { Auth } from 'firebase/auth';
import type { Database } from 'firebase/database';
import { logService } from '#lib/services/logService.svelte.ts';
import { rememberSession } from '#lib/services/accountFlag.ts';
import {
	EMULATOR,
	EMULATOR_COMMAND,
	EMULATOR_HOST,
	EMULATOR_PORTS,
	EMULATOR_PROJECT
} from './emulator';

/**
 * Під'єднання до Firebase — ліниве, анонімне й одне на застосунок.
 *
 * **Імпорти динамічні, і це не оптимізація.** Пакет `firebase` важить більше за
 * всю поточну збірку разом; статичний імпорт поклав би його в спільний чанк, і
 * кожен, хто зайшов почитати про заповідник, тягнув би SDK бази, у яку ніколи не
 * звернеться. Тут він приїжджає лише на екран спільної гри — і саме тому
 * `check:build` не червоніє.
 *
 * **Вхід анонімний.** Кімнату треба вміти створити з першого дотику: людина, яку
 * на вході питають пароль, до кімнати не доходить. Прив'язати акаунт (Google,
 * пошта) можна потім — Firebase дає `link`, і прогрес при цьому не гине.
 *
 * `apiKey` тут **не секрет**: для веб-застосунків він публічний за задумом і
 * приїжджає в кожну сторінку. Захист дають правила безпеки й список дозволених
 * доменів, а не приховування ключа.
 */

const CONFIG = {
	apiKey: 'AIzaSyBqSsnKynm_iWDr7qLZO7gwcp4VFZHXS40',
	authDomain: 'vet-crew-games.firebaseapp.com',
	databaseURL: 'https://vet-crew-games-default-rtdb.europe-west1.firebasedatabase.app',
	projectId: 'vet-crew-games',
	storageBucket: 'vet-crew-games.firebasestorage.app',
	messagingSenderId: '797702010405',
	appId: '1:797702010405:web:38e4e9918f115b795eb1cc'
};

/**
 * DEV — ДЕМО-ПРОЄКТ У ЛОКАЛЬНОМУ ЕМУЛЯТОРІ (`net/emulator.ts`), а не бойовий.
 *
 * Простір імен — `{проєкт}-default-rtdb`, і це не дрібниця: емулятор застосовує правила
 * рівно до однієї бази — тієї, яку створює за `firebase.dev.json`. На будь-яке інше ім'я
 * він піднімає порожню базу «дозволити все», і dev знову йшов би повз правила (заміряно в
 * `AudioRemote`: поле, додане в коді раніше, ніж у правилах, падало лише на проді).
 */
const EMULATOR_CONFIG = {
	apiKey: 'demo-key',
	authDomain: `${EMULATOR_PROJECT}.firebaseapp.com`,
	projectId: EMULATOR_PROJECT,
	databaseURL: `http://${EMULATOR_HOST}:${EMULATOR_PORTS.database}?ns=${EMULATOR_PROJECT}-default-rtdb`
};

/** Скільки чекати відповіді емулятора, перш ніж сказати, що його не запущено. */
const EMULATOR_WAIT_MS = 1500;

/**
 * ЧИ ЗАПУЩЕНО ЕМУЛЯТОР — до першого звернення до бази.
 *
 * Без цього незапущений емулятор не давав би помилки НІКОЛИ: `get()` бази без звʼязку не
 * падає, а чекає, і з відновленим входом (сесія лежить в IndexedDB) пошук висів би в
 * «Шукаємо гравця…» назавжди. `no-cors` — бо відповідь не потрібна, потрібен сам факт, що
 * порт відповів; помилка мережі тут і є «не запущено» (`utils/netProblem.ts` → `emulator`).
 */
async function emulatorUp(): Promise<void> {
	try {
		await fetch(`http://${EMULATOR_HOST}:${EMULATOR_PORTS.database}/.json`, {
			mode: 'no-cors',
			signal: AbortSignal.timeout(EMULATOR_WAIT_MS)
		});
	} catch (error) {
		throw new Error(`Firebase emulator is not running (${EMULATOR_COMMAND})`, { cause: error });
	}
}

export interface Connection {
	/**
	 * Хто я. Анонімний доти, доки до цього ж входу не привʼязали акаунт.
	 *
	 * Саме «до цього ж»: реєстрація — це `linkWithCredential`, тож `uid` при
	 * ній НЕ міняється, і все, що під ним лежить (кімнати, підписки, профіль),
	 * лишається на місці. Подробиці — у `net/account.ts`.
	 */
	uid: string;
	db: Database;
	/**
	 * Сам обʼєкт автентифікації — потрібен акаунтам, і лише їм.
	 *
	 * Гра його не торкається: кімнати живуть на `uid`, а не на користувачі.
	 * Але привʼязати акаунт, вийти чи спитати `isAnonymous` без нього
	 * неможливо, а другий `getAuth()` поруч дав би другий екземпляр на той
	 * самий застосунок.
	 */
	auth: Auth;
}

/**
 * Одне під'єднання на застосунок, і саме тому це проміс, а не функція.
 *
 * Два виклики поспіль (лобі й дошка) не мусять означати двох входів: перший
 * створює проміс, другий чекає на той самий. Синхронний прапорець «уже
 * підключаємось» тут не допоміг би — між перевіркою й записом лежить `await`.
 *
 * НЕВДАЛИЙ ВХІД НЕ ЗАПАМʼЯТОВУЄТЬСЯ. Доти відхилений проміс лишався тут назавжди:
 * `signInAnonymously`, що раз упав на хиткій мережі, робив кожне «створити»,
 * «увійти» й «швидку гру» миттєвою помилкою аж до перезавантаження сторінки, а
 * перелік кімнат — «недоступним» (аудит 2026-09-25). Повторний `initializeApp` з
 * тими самими налаштуваннями віддає той самий застосунок, тож нова спроба чиста.
 */
let pending: Promise<Connection> | null = null;

/** Зсув серверного часу — з `.info/serverTimeOffset`, щойно є під’єднання. */
let serverOffset = 0;
/** Відписка від зсуву: знімається разом із під’єднанням (`forget`). */
let off: (() => void) | null = null;
/** Справжній зсув приїхав (рукостискання зʼєднання); до того — нуль. */
let offsetArrived: Promise<void> = Promise.resolve();

/** Скільки чекати зсуву, перш ніж повірити годиннику пристрою: без звʼязку його не буде. */
export const OFFSET_WAIT_MS = 3000;

/**
 * СЕРВЕРНИЙ ЧАС ПОЗА КІМНАТОЮ — для всього, що звіряє серверні позначки
 * (`aliveAt`, `createdAt`) з «зараз» (аудит 2026-09-25).
 *
 * У кімнаті це давно `transport.now()`, а поза нею — перелік своїх партій, смуга
 * «вас чекають», прибирання своїх покинутих кімнат — брали годинник пристрою. На
 * ПК, чий годинник біжить на дві хвилини вперед, смуга не зʼявлялася ніколи, а
 * живі кімнати в списку показували кнопку «закрити покинуту». Поки під’єднання
 * немає, зсув нульовий — тобто рівно те, що було доти.
 */
export function serverNow(): number {
	return Date.now() + serverOffset;
}

/**
 * СЕРВЕРНИЙ ЧАС, ЯКОМУ ВЖЕ МОЖНА ВІРИТИ: після під’єднання й першого справжнього
 * зсуву — або після `OFFSET_WAIT_MS`, якщо звʼязку немає.
 *
 * `serverNow()` одразу після входу — ще годинник пристрою: зсув приходить із
 * рукостискання зʼєднання, а воно буває пізніше за вхід. Доти смуга «вас чекають»
 * на вході в застосунок і перелік своїх партій звірялися саме з ним — тобто
 * поправка на зсунутий годинник минала рівно той випадок, для якого її писали
 * (аудит 2026-09-26).
 */
export async function serverTime(): Promise<number> {
	await connect();
	let timer: ReturnType<typeof setTimeout> | undefined;
	await Promise.race([
		offsetArrived,
		new Promise<void>((resolve) => (timer = setTimeout(resolve, OFFSET_WAIT_MS)))
	]);
	clearTimeout(timer);
	return serverNow();
}

export function connect(): Promise<Connection> {
	pending ??= open().catch((error: unknown) => {
		pending = null;
		logService.warn('network', 'sign-in failed', { reason: String(error) });
		throw error;
	});
	return pending;
}

async function open(): Promise<Connection> {
	if (EMULATOR) await emulatorUp();
	const [{ initializeApp }, authModule, dbModule] = await Promise.all([
		import('firebase/app'),
		import('firebase/auth'),
		import('firebase/database')
	]);

	const app = initializeApp(EMULATOR ? EMULATOR_CONFIG : CONFIG);
	const auth: Auth = authModule.getAuth(app);
	// Під'єднатися до емулятора — ДО першого звернення: і входу, і бази (вимога SDK).
	if (EMULATOR) {
		authModule.connectAuthEmulator(auth, `http://${EMULATOR_HOST}:${EMULATOR_PORTS.auth}`, {
			disableWarnings: true
		});
	}
	const db = dbModule.getDatabase(app);
	if (EMULATOR) dbModule.connectDatabaseEmulator(db, EMULATOR_HOST, EMULATOR_PORTS.database);
	// Зсув приходить із рукостискання зʼєднання: окремого читання бази він не коштує.
	// Службовий вузол: скасовувати його нікому, тож обробника скасування немає.
	const { onValue, ref } = dbModule;
	const offsetNode = ref(db, '.info/serverTimeOffset');
	if (off) off();
	let arrived: () => void = () => {};
	offsetArrived = new Promise((resolve) => (arrived = resolve));
	off = onValue(offsetNode, (snapshot) => {
		// До рукостискання вузла немає зовсім: це «ще не знаю», а не нульовий зсув.
		if (!snapshot.exists()) return;
		const value = Number(snapshot.val());
		serverOffset = Number.isFinite(value) ? value : 0;
		arrived();
	});

	/*
	 * СПЕРШУ ЧЕКАЄМО, ПОКИ FIREBASE ВІДНОВИТЬ СЕСІЮ, і лише тоді дивимось, хто ми.
	 *
	 * Тут стояло просто `auth.currentUser ?? signInAnonymously(...)`, і це був
	 * найдорожчий дефект застосунку: `currentUser` одразу після `getAuth()` —
	 * ЗАВЖДИ `null`, бо сесія лежить в IndexedDB і читається асинхронно. Тобто
	 * умова не «уже ввійшли?», а «встигло прочитатися?» — і відповідь на неї на
	 * першому такті завжди «ні».
	 *
	 * Наслідок був не косметичний. Перезавантаження сторінки залогіненою людиною
	 * створювало НОВИЙ анонімний акаунт і робило його поточним, а справжній
	 * лишався в базі з усім, що під ним: профіль, підписки, рахунок, кімнати.
	 * На екрані це виглядало як «знову вікно логіну» — саме так автор і описав, —
	 * але втрачався не екран, а прив'язка до акаунта.
	 *
	 * `authStateReady()` віддає обіцянку, що спрацьовує рівно раз — після першого
	 * визначення стану (SDK 9.17+). До неї те саме доводилося робити руками через
	 * `onAuthStateChanged` з відпискою в першому виклику; тут це один рядок.
	 *
	 * Анонімний вхід лишається — але тепер він означає те, що й мав означати: «тут
	 * НЕМА кого відновлювати», а не «ще не встигли перевірити».
	 */
	await auth.authStateReady();

	const user = auth.currentUser ?? (await authModule.signInAnonymously(auth)).user;
	logService.sessionUid = user.uid;
	// Відтепер у браузера можуть бути свої кімнати — і лише відтепер про них
	// варто питати на вході в застосунок (`services/accountFlag.ts`).
	rememberSession();
	logService.info(
		'network',
		user.isAnonymous ? 'anonymous session ready' : 'account session ready'
	);

	return { uid: user.uid, db, auth };
}

/**
 * Скинути під'єднання. Потрібне тестам і виходу з акаунта — у грі не кличеться.
 */
export function forget(): void {
	pending = null;
	logService.sessionUid = null;
	if (off) off();
	off = null;
	serverOffset = 0;
	offsetArrived = Promise.resolve();
}
