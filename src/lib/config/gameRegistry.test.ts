// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
	ALL_GAME_IDS,
	GAME_REGISTRY,
	getAllRegisteredGames,
	getGamesByCategory,
	getOnlineCapableGames,
	getRegisteredGame,
	isGameOnlineCapable
} from './gameRegistry';

describe('GameRegistry (модульне масштабування ігор)', () => {
	it('реєстр містить усі базові та розширені ігри платформи', () => {
		const games = getAllRegisteredGames();
		expect(GAME_REGISTRY.size).toBe(games.length);
		expect(games.length).toBeGreaterThanOrEqual(9);

		const ids = games.map((g) => g.id);
		expect(ids).toContain(ALL_GAME_IDS.pairs);
		expect(ids).toContain(ALL_GAME_IDS.quiz);
		expect(ids).toContain(ALL_GAME_IDS.reserve);
		expect(ids).toContain(ALL_GAME_IDS.mythbusters);
		expect(ids).toContain(ALL_GAME_IDS.feeding);
		expect(ids).toContain(ALL_GAME_IDS.habitat);
	});

	it('кожен дескриптор гри має унікальний ID, непорожній маршрут і категорію', () => {
		const games = getAllRegisteredGames();
		const routes = new Set<string>();

		for (const game of games) {
			expect(game.id).toBeTruthy();
			expect(game.route).toBeTruthy();
			expect(game.titleKey).toBeTruthy();
			expect(game.category).toBeTruthy();
			expect(game.capabilities.minPlayers).toBeGreaterThanOrEqual(1);
			expect(game.capabilities.maxPlayers).toBeGreaterThanOrEqual(game.capabilities.minPlayers);

			expect(routes.has(game.route)).toBe(false);
			routes.add(game.route);
		}
	});

	it('коректно фільтрує ігри з підтримкою онлайну', () => {
		const onlineGames = getOnlineCapableGames();
		expect(onlineGames.length).toBeGreaterThanOrEqual(2);
		expect(onlineGames.some((g) => g.id === ALL_GAME_IDS.pairs)).toBe(true);
		expect(onlineGames.some((g) => g.id === ALL_GAME_IDS.quiz)).toBe(true);

		expect(isGameOnlineCapable(ALL_GAME_IDS.pairs)).toBe(true);
		expect(isGameOnlineCapable(ALL_GAME_IDS.quiz)).toBe(true);
		expect(isGameOnlineCapable(ALL_GAME_IDS.reserve)).toBe(false);
	});

	it('коректно вибирає ігри за категорією', () => {
		const educational = getGamesByCategory('educational');
		expect(educational.length).toBeGreaterThanOrEqual(4);
		expect(educational.some((g) => g.id === ALL_GAME_IDS.feeding)).toBe(true);

		const exploration = getGamesByCategory('exploration');
		expect(exploration.length).toBe(1);
		expect(exploration[0].id).toBe(ALL_GAME_IDS.reserve);
		expect(exploration[0].capabilities.threeD).toBe(true);
	});

	it('getRegisteredGame повертає точний дескриптор або undefined', () => {
		const pairs = getRegisteredGame(ALL_GAME_IDS.pairs);
		expect(pairs?.route).toBe('pairs');
		expect(pairs?.capabilities.seedBased).toBe(true);

		// @ts-expect-error перевірка неіснуючого ID
		expect(getRegisteredGame('non-existent')).toBeUndefined();
	});
});
