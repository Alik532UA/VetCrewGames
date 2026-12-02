import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { as, closeAll, peek, signedIn, type Connection } from './emulatorSession';

/**
 * ОСОБА — ЛИШЕ ПРИВʼЯЗАНОМУ АКАУНТУ, над справжніми правилами й SDK (аудит 2026-09-25).
 *
 * Правило бази тепер дивиться, чим людина ввійшла: профіль, псевдонім, пошук,
 * підписки й таблицю лідерів анонімному входу не пише. Гейт `check-rules.mjs`
 * доводить відмову, але не доводить головного для людини: що після привʼязки пошти
 * ТОЙ САМИЙ `uid` одразу може записати профіль. Для цього токен має стати
 * неанонімним ще до першого запису (`freshToken` у `net/account.ts`), і перевірити
 * це можна лише справжнім SDK: підставка не має ні токенів, ні правил.
 *
 * Зворотні експерименти (2026-09-26): зняти умову з УСІХ вузлів особи — червоніє
 * перше твердження («анонімний вхід»). Лише з профілю — зелено, і це правильно:
 * `saveProfile` пише профіль разом із псевдонімом одним записом, а псевдонім аноніма
 * однаково не пускає; окремі умови перевіряє гейт `check-rules.mjs`. Прибрати
 * `freshToken` із `linkEmail` — теж зелено: SDK оновлює токен при привʼязці й сам,
 * а виклик лишено як страховку, що не залежить від порядку всередині SDK.
 */

vi.mock('#lib/net/firebase.ts', async () => {
	const { currentConnection } = await import('#lib/net/emulatorSession.ts');
	return {
		connect: currentConnection,
		forget: () => {},
		serverNow: () => Date.now(),
		serverTime: async () => Date.now()
	};
});

let guest: Connection;

beforeAll(async () => {
	guest = await signedIn('identity-guest');
});

afterAll(() => closeAll([guest]));

describe('особа й вхід', () => {
	it('анонім профілю не пише, а щойно привʼязав пошту — пише тим самим uid', async () => {
		const account = await import('./account');
		const handle = `id_${Date.now() % 1_000_000_000}`;
		const profile = { name: 'Гість', handle };

		await expect(
			as(guest, () => account.saveProfile(profile, undefined, true)),
			'анонімний вхід'
		).rejects.toThrow(/permission/i);

		await as(guest, () =>
			account.linkEmail(`identity-${Date.now()}@example.test`, 'emulator-only')
		);
		await as(guest, () => account.saveProfile(profile, undefined, true));

		expect(await peek(guest, `users/${guest.uid}/profile/handle`)).toBe(handle);
		expect(await peek(guest, `handles/${handle}`)).toBe(guest.uid);
	});

	/**
	 * ЗМІНА ПСЕВДОНІМА над справжнім SDK (аудит 2026-09-25): новий займається тим
	 * самим записом, що й профіль, а старий звільняється — і з реєстру, і з пошуку.
	 * Саме тут жила знахідка про застарілі записи пошуку: лишений старий запис
	 * тримав псевдонім за людиною, яка вже пішла далі.
	 */
	it('новий псевдонім займається, старий звільняється з реєстру й пошуку', async () => {
		const account = await import('./account');
		const before = await as(guest, () => account.readMyProfile());
		expect(before?.handle, 'перевірка жива: профіль із псевдонімом є').toBeTruthy();
		const next = `id2_${Date.now() % 1_000_000_000}`;

		await as(guest, () =>
			account.saveProfile({ name: 'Гість', handle: next }, before!.handle, true)
		);

		expect(await peek(guest, `users/${guest.uid}/profile/handle`)).toBe(next);
		expect(await peek(guest, `handles/${next}`)).toBe(guest.uid);
		expect(await peek(guest, `find/${next}`)).toBe(guest.uid);
		expect(await peek(guest, `handles/${before!.handle}`), 'старий у реєстрі').toBeNull();
		expect(await peek(guest, `find/${before!.handle}`), 'старий у пошуку').toBeNull();
	});
});
