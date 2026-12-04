import { describe, expect, it } from 'vitest';
import { planOfflineRoutes } from './offlineRoutes';

const BASE = '/VetCrewGames';

describe('offline route planning', () => {
	it('selects the default home and prerendered locale homes independent of locale-code length', () => {
		const routes = planOfflineRoutes(BASE, [
			`${BASE}/`,
			`${BASE}/en/`,
			`${BASE}/pon/`,
			`${BASE}/en-us/`,
			`${BASE}/pon/game-family/`,
			'/another-app/de/'
		]);

		expect(routes.starts).toEqual([
			`${BASE}/`,
			`${BASE}/en/`,
			`${BASE}/pon/`,
			`${BASE}/en-us/`
		]);
	});

	it('keeps locale-prefixed, account, beta, online, and out-of-base routes out of game precache', () => {
		const routes = planOfflineRoutes(BASE, [`${BASE}/`, `${BASE}/pon/`]);

		expect(routes.isOfflineGameRoute(`${BASE}/game-family/`)).toBe(true);
		expect(routes.isOfflineGameRoute(`${BASE}/pon/game-family/`)).toBe(false);
		expect(routes.isOfflineGameRoute(`${BASE}/online/`)).toBe(false);
		expect(routes.isOfflineGameRoute(`${BASE}/account/profile/`)).toBe(false);
		expect(routes.isOfflineGameRoute(`${BASE}/beta-test-checklists/`)).toBe(false);
		expect(routes.isOfflineGameRoute('/another-app/game-family/')).toBe(false);
	});
});
