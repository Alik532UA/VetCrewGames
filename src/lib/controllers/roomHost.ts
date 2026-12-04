import { rosterOf } from '#lib/utils/roster.ts';
import { logService } from '#lib/services/logService.svelte.ts';
import { toast } from './toast.svelte';
import type { RoomMatch, RoomSession } from './roomSession.svelte';

/**
 * ДІЇ ГОСПОДАРЯ — старт, реванш і закриття кімнати (сьомий аудит, A7-3).
 *
 * Окремо від `RoomSession` з тієї самої причини, що `roomPolicies` і `roomAvatar`: сесія
 * стояла на межі розміру контролера, а наступні правки — межа часу входу, зміна акаунта
 * в іншій вкладці — лягають саме в неї. Тут лише логіка кроку; каркас запису (перевірка,
 * транспорт, помилка вголос) — `RoomSession.hostAction`, і сесія кличе ці функції своїми
 * методами з тими самими іменами.
 */

/** Почати партію. `auto` — це відлік, а не людина: невдача зупиняє автоматику. */
export async function hostStart<M extends RoomMatch>(
	session: RoomSession<M>,
	auto = false
): Promise<void> {
	const match = session.match;
	// Партія вже йде (друга вкладка господаря встигла першою): дубль старту база
	// відкидає цілком (A2), тож і писати його нема чого.
	if (!match || match.status === 'playing' || (auto && session.autoHalted)) return;
	if (!session.canStart) {
		toast.info('pairs.needPlayers');
		return;
	}
	// Склад заморожується тим самим записом, що й старт (`RoomInfo.roster`).
	const config = session.game.startConfig?.(match.members, session.online);
	const started = await session.hostAction((transport) =>
		transport.setStatus('playing', rosterOf(session.presentPlayers), config)
	);
	if (!started) {
		// Відмову дубля (партію почала інша вкладка) зупинкою автоматики не рахуємо.
		if (auto && session.match?.status !== 'playing') session.autoHalted = true;
		return;
	}
	// Партія, що вже йде, у переліку обіцяла б гру, а давала роль глядача. Лише
	// ПІСЛЯ старту: доти невдалий старт ще й прибирав кімнату з переліку.
	session.lobby.unpublish();
}

/**
 * Закрити кімнату — ЯВНОЮ дією: «пішов назовсім» від «перезавантажив» не відрізнити.
 *
 * `to` — куди піти після закриття (кнопка «Головне меню» у фіналі, прохання автора
 * 2026-09-29: «це те саме, що закрити кімнату»); без нього — на двері цієї ж гри.
 */
export async function hostClose<M extends RoomMatch>(
	session: RoomSession<M>,
	to?: string
): Promise<void> {
	if (!session.match || !session.amHost) return;
	// Спершу з переліку: навпаки був би рядок кімнати, якої вже немає.
	session.lobby.unpublish();
	await session.act('room not closed', async () => {
		await session.net.closeRoom(session.code);
		await session.place.exit(to);
	});
}

/**
 * Реванш — з тими, хто в кімнаті й на звʼязку ЗАРАЗ, і лише коли їх досить.
 *
 * Доти мінімуму тут не перевіряв ніхто: господар, від якого пішов суперник,
 * перезапускав партію сам із собою — «вигравав» її й отримував бали за
 * перемогу на кожному реванші, бо разовість нагороди тримається на зерні, а
 * зерно в реванша нове (аудит 2026-09-24).
 *
 * Зерно реваншу — з тієї самої дороги, що й зерно нової кімнати: випадковість
 * живе на сторінці, а не в контролері (`quizSeed.test.ts`).
 */
export async function hostRematch<M extends RoomMatch>(session: RoomSession<M>): Promise<void> {
	if (!session.canStart) {
		toast.info('pairs.needPlayers');
		return;
	}
	const match = session.match;
	await session.hostAction((transport) =>
		transport.restart(
			(match && session.game.rematchSeed?.(match)) ?? session.game.newRoom().seed,
			rosterOf(session.presentPlayers),
			session.game.startConfig?.(match?.members ?? [], session.online)
		)
	);
}

async function peekReturnRoom<M extends RoomMatch>(
	session: RoomSession<M>,
	code: string
): Promise<Awaited<ReturnType<RoomSession<M>['net']['peekRoom']>> | null> {
	try {
		return await session.net.peekRoom(code);
	} catch (error) {
		logService.warn('network', 'previous room not checked', { code, reason: String(error) });
		return null;
	}
}

/**
 * ЯВНИЙ ВИХІД ІЗ КІМНАТИ (кнопка «Головне меню» для гостя або «Назад» у лобі/фіналі).
 *
 * Прибирає свій рядок `members/{uid}`, щоб у кімнаті не лишалося привидів, а якщо
 * пішов господар — решта гравців одразу підхоплює ведення (`watchHost`). Якщо
 * господар лишався в кімнаті один — закриває порожню кімнату цілком.
 */
export async function hostLeave<M extends RoomMatch>(
	session: RoomSession<M>,
	to?: string
): Promise<void> {
	const code = session.code;
	if (code && session.match) {
		try {
			if (session.amHost && session.match.members.length <= 1) {
				session.lobby.unpublish();
				await session.net.closeRoom(code);
			} else {
				await session.net.leaveRoom?.(code);
			}
		} catch (error) {
			logService.warn('network', 'room exit did not reach server', {
				code,
				reason: String(error)
			});
			// Навігація назад або в меню не має блокуватися помилкою мережі.
		}
	}
	session.exitToGate();
	await session.place.exit(to);
}

/**
 * КРОК «НАЗАД» (кнопка в шапці або на екрані вибору при переїзді).
 *
 * Якщо господар щойно перейшов сюди з іншої кімнати (`?from`), і нова кімната ще
 * в лобі без інших учасників — прибирає `nextCode` у старій кімнаті, закриває
 * порожню нову й повертає господаря назад у стару кімнату. Посеред активної партії
 * лишає рядок для можливого повернення; у лобі чи після партії — виходить чисто.
 */
export async function hostBack<M extends RoomMatch>(session: RoomSession<M>): Promise<void> {
	const from = session.place.fromRoom?.() ?? '';
	if (session.code === '') {
		if (from) {
			const prev = await peekReturnRoom(session, from);
			if (prev && session.place.returnTo) {
				await session.place.returnTo(prev.gameId, from);
				return;
			}
		}
		await session.place.hub();
		return;
	}
	if (
		from &&
		session.match?.status === 'lobby' &&
		session.amHost &&
		(session.match.members.length ?? 0) <= 1
	) {
		const prev = await peekReturnRoom(session, from);
		await session.place.clearAnnounce?.(from);
		session.lobby.unpublish();
		try {
			await session.net.closeRoom(session.code);
		} catch (error) {
			logService.warn('network', 'temporary room not closed', {
				code: session.code,
				reason: String(error)
			});
		}
		session.exitToGate();
		if (prev && session.place.returnTo) {
			await session.place.returnTo(prev.gameId, from);
			return;
		}
		await session.place.hub();
		return;
	}
	if (session.match?.status === 'playing') {
		await session.place.exit();
		return;
	}
	await hostLeave(session);
}
