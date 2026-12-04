import { withRoom, withoutRoom } from '#lib/utils/roomUrl.ts';
import { announceFrom, clearFrom } from '#lib/utils/crossGame.ts';
import type { RoomPlace } from './roomGame';

/** Крок в історії — `goto` із `$app/navigation`, переданий сторінкою. */
export type Navigate = (url: URL, options: { reset: boolean; replace?: boolean }) => Promise<void>;

/**
 * КУДИ ВЕДУТЬ ДВЕРІ — шляхи з мовою сторінки (`langPath`), бо лише сторінка її знає.
 *
 * `game` — сторінка онлайн-гри за `gameId` кімнати; `null` — такої гри немає.
 */
export interface PlaceRoutes {
	hub(): string;
	game(gameId: string): string | null;
}

/**
 * АДРЕСА СТОРІНКИ КІМНАТИ — одна на обидві гри.
 *
 * Доти цей обʼєкт стояв на обох сторінках копією слово в слово — і перевірити
 * його не було чим: маршрут тест не бере (аудит 2026-09-24). Тепер адреса й
 * перехід приходять аргументами, тож у тесті замість браузера — звичайний `URL`.
 *
 * Адреса — ДЖЕРЕЛО ПРАВДИ про кімнату, і крок в історії робить `goto`, а не
 * `pushState`: поверхнева маршрутизація не присвоює `page.url`, і ефект «адреса —
 * джерело правди» бачив би «кімнати немає» одразу після входу (дефект 2026-08-24,
 * під інваріантом у `src/structure.test.ts`).
 *
 * `browser` — бо на пререндері адреси з `?room` немає, а `page.url.searchParams`
 * під час пререндеру КИДАЄ (локальна пастка в AGENTS.md).
 *
 * Двері без наміру (`hub`), нова кімната замість тієї, яку нікому вести (`recreate`), і
 * кімната іншої гри (`elsewhere`) — ЗАМІНОЮ запису в історії: «назад» не мусить вертати на
 * адресу, з якої сторінка саме пішла сама.
 */
export function roomPlace(
	url: () =>
		| URL
		| { readonly searchParams: { get(name: string): string | null }; readonly href: string },
	navigate: Navigate,
	browser: boolean,
	routes: PlaceRoutes
): RoomPlace {
	const step = { reset: false };
	const replace = { ...step, replace: true };
	const currentUrl = () => new URL(url().href);
	const param = (name: string) => (browser ? url().searchParams.get(name) : null);
	/*
	 * КУДИ ВИХОДИМО, коли це вже названо (`exit(to)`). Господар, що закрив кімнату кнопкою
	 * «Головне меню», виходить туди — а політика кімнати, побачивши її закритою, кличе
	 * `exit()` сама й повернула б його на двері гри. Хто з двох викликів буде останнім,
	 * не відомо, тож ціль одна на обидва.
	 */
	let leavingTo: string | null = null;
	let movedFrom = '';
	return {
		urlRoom: () => param('room') ?? '',
		moved: () => param('move') === '1',
		remember: async (code) => {
			if (!browser) return;
			// Адреса з наміром (`?create`, `?from`) свою справу зробила — ЗАМІНОЮ: «назад» із
			// кімнати не мусить вертати на неї, бо двері створили б ще одну кімнату.
			const current = currentUrl();
			const from = current.searchParams.get('from');
			if (from) movedFrom = from;
			const intent = current.searchParams.has('create') || current.searchParams.has('from');
			await navigate(withRoom(current, code), intent ? replace : step);
		},
		exit: (to) => {
			if (to) leavingTo = to;
			return leavingTo
				? navigate(new URL(leavingTo, currentUrl()), replace)
				: navigate(withoutRoom(currentUrl()), step);
		},
		announce: (code) => announceFrom(currentUrl(), code),
		clearAnnounce: (fromCode) => clearFrom(fromCode),
		fromRoom: () => param('from') ?? movedFrom,
		returnTo: async (gameId, code) => {
			movedFrom = '';
			const path = routes.game(gameId);
			if (path === null) {
				await navigate(new URL(routes.hub(), currentUrl()), replace);
				return;
			}
			const next = new URL(path, currentUrl());
			next.searchParams.set('room', code);
			next.searchParams.set('move', '1');
			await navigate(next, replace);
		},
		creating: () => {
			const wanted = param('create');
			return wanted === 'friends' ? true : wanted === 'everyone' ? false : null;
		},
		choosing: () => param('from') !== null && param('create') === null,
		hub: () => navigate(new URL(routes.hub(), currentUrl()), replace),
		recreate: (isPrivate) => {
			const next = withoutRoom(currentUrl());
			next.searchParams.set('create', isPrivate ? 'friends' : 'everyone');
			return navigate(next, replace);
		},
		elsewhere: (gameId, code) => {
			const path = routes.game(gameId);
			if (path === null) return false;
			const next = new URL(path, currentUrl());
			next.searchParams.set('room', code);
			// Людина вже вирішила зайти — вікна «вас запросили» на тій сторінці їй не треба.
			next.searchParams.set('move', '1');
			void navigate(next, replace);
			return true;
		}
	};
}
