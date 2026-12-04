import { logService } from '#lib/services/logService.svelte.ts';
import type { RoomMatch, RoomSession } from './roomSession.svelte';

/** Вихід із кімнати й крок «Назад» — окремо від дій господаря над партією. */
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
 * ЯВНО ВИЙТИ З КІМНАТИ: прибрати свій рядок складу перед переходом.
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
		}
	}
	session.exitToGate();
	await session.place.exit(to);
}

/**
 * КРОК «НАЗАД» із кімнати або з вибору гри після переїзду між кімнатами.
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
