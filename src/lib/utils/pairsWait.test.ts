// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Member } from '#lib/net/roomTypes.ts';
import { AWAY_HOLD_DELAY_MS } from './awayWait';
import { AWAY_WAIT_MS } from '#lib/controllers/turnLimit.ts';
import { PairsHold, pairsWaitView, type PairsWaitSource } from './pairsWait';

const HOST: Member = { uid: 'u1', name: 'Господар', role: 'player', order: 1 };
const GUEST: Member = { uid: 'u2', name: 'Гість', role: 'player', order: 2 };
const WATCHER = 'u3';

function makeMatch(over: Partial<PairsWaitSource> = {}): PairsWaitSource {
	return {
		status: 'playing',
		over: false,
		actor: { id: GUEST.uid },
		players: [HOST, GUEST],
		left: [],
		turnSince: 1_000,
		...over
	};
}

describe('pairsWaitView', () => {
	it('вікно не відкривається, коли поточний гравець на звʼязку або черга моя', () => {
		expect(pairsWaitView(makeMatch(), [HOST.uid, GUEST.uid], {}, 5_000, HOST.uid).waiting).toBe(
			false
		);
		expect(pairsWaitView(makeMatch(), [HOST.uid], { [GUEST.uid]: 4_000 }, 5_000, GUEST.uid).waiting).toBe(
			false
		);
	});

	it('відкриває паузу на 10 секунд, коли зник гравець, чия черга', () => {
		const disappearedAt = 5_000;
		const modalOpenedAt = disappearedAt + AWAY_HOLD_DELAY_MS;
		const view = pairsWaitView(
			makeMatch(),
			[HOST.uid],
			{ [GUEST.uid]: disappearedAt },
			modalOpenedAt,
			HOST.uid
		);
		expect(view.waiting).toBe(true);
		expect(view.awayActor?.uid).toBe(GUEST.uid);
		expect(view.secondsLeft).toBe(10);
		expect(view.canAct).toBe(true);
		expect(view.canContinueWithout).toBe(false);
		expect(view.canEnd).toBe(false);
	});

	it('розблоковує «Продовжити без гравця» та «Завершити» рівно через 10 секунд', () => {
		const disappearedAt = 5_000;
		const readyAt = disappearedAt + AWAY_HOLD_DELAY_MS + AWAY_WAIT_MS;
		const before = pairsWaitView(
			makeMatch(),
			[HOST.uid],
			{ [GUEST.uid]: disappearedAt },
			readyAt - 1,
			HOST.uid
		);
		expect(before.secondsLeft).toBe(1);
		expect(before.canContinueWithout).toBe(false);

		const after = pairsWaitView(
			makeMatch(),
			[HOST.uid],
			{ [GUEST.uid]: disappearedAt },
			readyAt,
			HOST.uid
		);
		expect(after.secondsLeft).toBe(0);
		expect(after.canContinueWithout).toBe(true);
		expect(after.canEnd).toBe(true);
	});

	it('глядач бачить вікно очікування, але без кнопок дій у партії', () => {
		const view = pairsWaitView(
			makeMatch(),
			[HOST.uid],
			{ [GUEST.uid]: 5_000 },
			5_000 + AWAY_HOLD_DELAY_MS + AWAY_WAIT_MS,
			WATCHER
		);
		expect(view.waiting).toBe(true);
		expect(view.canAct).toBe(false);
		expect(view.canContinueWithout).toBe(false);
		expect(view.canEnd).toBe(false);
	});
});

describe('PairsHold', () => {
	it('рахує паузу й повертає тривалість при поверненні гравця в межах тієї ж черги', () => {
		const hold = new PairsHold();
		expect(hold.follow(1_000, true, 3, 500)).toBeNull();
		expect(hold.heldNow(4_000, 3)).toBe(3_500);

		const released = hold.follow(6_000, false, 3, 500);
		expect(released).toEqual({ round: 3, ms: 5_500 });
		expect(hold.heldNow(7_000, 3)).toBeNull();
	});

	it('скидає стару паузу без запису, якщо черга вже перейшла на інший номер ходу', () => {
		const hold = new PairsHold();
		hold.follow(1_000, true, 3, 0);
		expect(hold.follow(12_000, false, 4, 0)).toBeNull();
	});
});
