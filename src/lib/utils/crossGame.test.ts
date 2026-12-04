// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * ПЕРЕЇЗД У ДРУГУ ОНЛАЙН-ГРУ після фіналу.
 *
 * Прохання автора: «після фіналу можна повторити і поточну гру „Грати знову“, і
 * іншу гру, якщо тільки що була гра „знайти пару“, то можна „вікторину“, і
 * навпаки». З двох варіантів автор вибрав той, у якому група лишається разом:
 * «господар створює кімнату іншої гри, а решті в старій кімнаті зʼявляється кнопка
 * „перейти“ з її кодом».
 *
 * ## Що саме тут стережеться
 *
 *  * **кожна гра веде в ДРУГУ.** Помилка в мапі дає посилання «зіграти в те саме»,
 *    і воно виглядає робочим: кімната створюється, гра та сама;
 *  * **підпис називає ГРУ, а не дію.** «Зіграти в іншу» не каже, у що саме, а
 *    вибір між двома іграми — це і є питання;
 *  * **код старої кімнати їде в адресу.** Без нього нова кімната не знає, кому
 *    сказати про себе, — тобто решта гравців нічого не побачить, і вся річ
 *    зводиться до звичайного посилання в лобі;
 *  * **без переїзду немає кнопки «перейти».** `null` тут означає «ще нікуди», і
 *    порожнє посилання читалося б як «кнопка не працює»;
 *  * **код проходить через кодування.** Він короткий і літерний, але адреса
 *    збирається рядком, і будь-яке майбутнє розширення алфавіту не має права
 *    поламати посилання.
 *
 * Зворотні експерименти (AI-AGENT-PITFALLS-v8 § 1.1) — три, кожен червонив рівно
 * свій пункт: мапу `OTHER` замінено на тождність; підписи в `INVITE` переставлено
 * місцями; `?from` прибрано з посилання. Усі три зроблені.
 */

vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string>) =>
		route.replace('[[lang=lang]]', params.lang ?? ''),
	asset: (path: string) => path
}));

const announceNext = vi.fn(async (_from: string, _next: string | null) => {});
vi.mock('#lib/net/rtdbRoom.ts', () => ({ announceNext }));

const { announceFrom, clearFrom, crossGameLinks, isOnlineGame, onlineRoute, onlineRoutes } =
	await import('./crossGame');
const { langPath } = await import('#lib/i18n/routing.ts');

describe('маршрути онлайн-ігор', () => {
	it('розпізнає лише підтримувані ігри й бере поточну мову для обох адрес', () => {
		let lang: 'uk' | 'en' = 'uk';
		const routes = onlineRoutes(() => lang);

		expect(isOnlineGame('pairs')).toBe(true);
		expect(isOnlineGame('quiz')).toBe(true);
		expect(isOnlineGame('other')).toBe(false);
		expect(onlineRoute('pairs')).toBe('pairs/online');
		expect(onlineRoute('quiz')).toBe('quiz/online');
		expect(routes.game('pairs')).toBe(langPath('uk', 'pairs/online'));
		expect(routes.game('unknown')).toBeNull();
		expect(routes.hub()).toBe(langPath('uk', 'online'));

		lang = 'en';
		expect(routes.game('quiz')).toBe(langPath('en', 'quiz/online'));
		expect(routes.hub()).toBe(langPath('en', 'online'));
	});

	it('оголошує й прибирає переїзд лише за наявності коду старої кімнати', async () => {
		announceNext.mockClear();

		await announceFrom(new URL('https://x.test/quiz/online/'), 'new');
		await clearFrom('');
		expect(announceNext).not.toHaveBeenCalled();

		await announceFrom(new URL('https://x.test/quiz/online/?from=old'), 'new');
		await clearFrom('old');
		expect(announceNext).toHaveBeenNthCalledWith(1, 'old', 'new');
		expect(announceNext).toHaveBeenNthCalledWith(2, 'old', null);
	});

	it('не приховує помилку запису оголошення переїзду', async () => {
		announceNext.mockRejectedValueOnce(new Error('offline'));

		await expect(announceFrom(new URL('https://x.test/quiz/online/?from=old'), 'new')).rejects.toThrow(
			'offline'
		);
	});
});

describe('переїзд у другу гру', () => {
	it('кожна гра веде в ДРУГУ, і підпис називає саме її', () => {
		const fromPairs = crossGameLinks('uk', 'pairs', 'ab', null);
		const fromQuiz = crossGameLinks('uk', 'quiz', 'ab', null);

		expect(fromPairs.create, '«Знайди пару» веде не у вікторину').toContain('/quiz/online/');
		expect(fromPairs.createLabel, 'підпис не називає гру, у яку йдуть').toBe('room.playQuiz');
		expect(fromPairs.nextHint, 'пояснення переїзду не називає вікторину').toBe('room.nextQuiz');
		expect(fromQuiz.create, 'вікторина веде не в «Знайди пару»').toContain('/pairs/online/');
		expect(fromQuiz.createLabel).toBe('room.playPairs');
		expect(fromQuiz.nextHint, 'пояснення переїзду не називає «Знайди пару»').toBe('room.nextPairs');
	});

	it('код старої кімнати їде в адресу й наслідує публічність кімнати', () => {
		// Без нього нова кімната не знає, кому сказати про себе, — і решта гравців
		// нічого не побачить.
		expect(crossGameLinks('uk', 'pairs', 'ab', null).create).toContain('?from=ab');
		expect(crossGameLinks('uk', 'pairs', 'ab', null, true).create).toContain('create=everyone');
		expect(crossGameLinks('uk', 'pairs', 'ab', null, false).create).toContain('create=friends');
	});

	it('кімнати ще немає — посилання без `from`', () => {
		const links = crossGameLinks('uk', 'pairs', '', null);
		expect(links.create, 'порожній код поїхав у адресу').not.toContain('from=');
	});

	it('без оголошеного переїзду кнопки «перейти» немає', () => {
		expect(crossGameLinks('uk', 'pairs', 'ab', null).next).toBeNull();
	});

	it('переїзд оголошено — посилання веде в НОВУ кімнату за кодом', () => {
		const links = crossGameLinks('uk', 'pairs', 'ab', 'xyz');
		expect(links.next).toContain('/quiz/online/');
		expect(links.next).toContain('?room=xyz');
	});

	it('код проходить через кодування адреси', () => {
		const links = crossGameLinks('uk', 'pairs', 'a b', 'x&y');
		expect(links.create, 'пробіл поїхав у адресу як є').toContain('a%20b');
		expect(links.next, 'амперсанд поїхав у адресу як є').toContain('x%26y');
	});
});

/**
 * ОБВʼЯЗКА: кнопки стоять в обох іграх, і оголошення переїзду теж.
 *
 * Перевіряється по джерелах, бо це розмітка двох екранів підсумку й два виклики на
 * двох сторінках. Найважливіше — САМЕ парність: зробити половину (кнопку в одній
 * грі, оголошення в другій) легко, і зламане буде лише в одному напрямку — тобто
 * помітить це той, хто випадково піде саме туди.
 */
/**
 * ГОЛОВНЕ МЕНЮ — разом із переїздом (прохання автора 2026-09-29): у фіналі це й «закрити кімнату»
 * господаря, і посилання гостя, тож адреса — мовою сторінки.
 */
describe('головне меню після партії', () => {
	it('веде на головну мовою сторінки', () => {
		expect(crossGameLinks('uk', 'quiz', '42', null).menu).toBe(langPath('uk'));
		expect(crossGameLinks('en', 'pairs', '42', null).menu).toBe(langPath('en'));
	});
});

describe('обвʼязка переїзду', () => {
	const read = (path: string) => readFileSync(path, 'utf8');

	it('кнопки є в підсумку ОБОХ ігор', () => {
		for (const file of [
			// Підсумок «Знайди пару» — вікно поверх карток (`PairsResult`, 2026-09-28).
			'src/lib/components/pairs/PairsResult.svelte',
			'src/lib/components/quiz/QuizRoom.svelte'
		]) {
			const source = read(file);
			expect(source, `${file}: немає кнопки «перейти»`).toContain('data-testid="room-next-link"');
			expect(source, `${file}: немає кнопки «зіграти в іншу»`).toContain(
				'data-testid="room-other-game-link"'
			);
		}
		expect(read('src/lib/components/pairs/PairsResult.svelte')).toContain(
			'data-testid="room-next-hint"'
		);
		expect(read('src/lib/components/quiz/QuizReveal.svelte')).toContain(
			'data-testid="room-next-hint"'
		);
		expect(read('src/lib/components/quiz/QuizRoom.svelte')).toContain('nextHint=');
	});

	it('оголошення переїзду стоїть на ОБОХ сторінках', () => {
		// Адреса кімнати тепер одна на обидві сторінки (`controllers/roomPlace.ts`,
		// аудит 2026-09-24): оголошення — у ній, а сторінки мусять її брати.
		expect(read('src/lib/controllers/roomPlace.ts')).toContain('announceFrom(currentUrl(), code)');
		for (const file of [
			'src/routes/[[lang=lang]]/pairs/online/+page.svelte',
			'src/routes/[[lang=lang]]/quiz/online/+page.svelte'
		]) {
			// Пробіли й переноси — справа форматера, а не зміст виклику.
			expect(read(file), `${file}: нова кімната не каже старій про себе`).toMatch(
				/roomPlace\(\s*\(\) => page\.url,\s*goto,\s*browser,\s*onlineRoutes\(\(\) => lang\)\s*\)/
			);
		}
	});
	/**
	 * ПЕРЕЇЗД ГРУПИ БЕЗ ВІКНА «ВАС ЗАПРОСИЛИ» (рішення автора 2026-09-26): ці люди
	 * хвилину тому грали разом і все про себе вже сказали.
	 *
	 * Зворотний експеримент: прибрати `move=1` з посилання — червоніє.
	 */
	it('посилання «перейти» каже, що це переїзд групи', () => {
		const next = new URL(crossGameLinks('uk', 'pairs', 'ab', '77').next ?? '', 'https://x.test');
		expect(next.searchParams.get('room')).toBe('77');
		expect(next.searchParams.get('move')).toBe('1');
	});
});
