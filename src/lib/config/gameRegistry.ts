import { GAME_ID, type GameId as BaseGameId } from './menu-games';
import type { RouteRest } from '$lib/i18n/routing';
import type { TranslationKey } from '$lib/i18n/translations/uk';

export const ALL_GAME_IDS = {
	...GAME_ID,
	pairs: 'pairs',
	quiz: 'quiz',
	reserve: 'reserve'
} as const;

export type RegisteredGameId = (typeof ALL_GAME_IDS)[keyof typeof ALL_GAME_IDS];

export type GameCategory = 'matching' | 'quiz' | 'exploration' | 'educational' | 'puzzle';

export interface GameCapabilities {
	readonly online: boolean;
	readonly seedBased: boolean;
	readonly threeD: boolean;
	readonly minPlayers: number;
	readonly maxPlayers: number;
}

export interface GameDescriptor {
	readonly id: RegisteredGameId;
	readonly titleKey: TranslationKey;
	readonly route: RouteRest;
	readonly category: GameCategory;
	readonly capabilities: GameCapabilities;
	readonly tags: readonly string[];
}

/**
 * Єдиний реєстр усіх ігор платформи VetCrewGames.
 * Забезпечує модульне масштабування: додавання нової гри відбувається
 * через декларативну реєстрацію дескриптора без ручного переписування роутерів і лобі.
 */
export const GAME_REGISTRY: ReadonlyMap<RegisteredGameId, GameDescriptor> = new Map([
	[
		ALL_GAME_IDS.pairs,
		{
			id: ALL_GAME_IDS.pairs,
			titleKey: 'menu.game.memory',
			route: 'pairs',
			category: 'matching',
			capabilities: {
				online: true,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 2
			},
			tags: ['memory', 'animals', 'multiplayer']
		}
	],
	[
		ALL_GAME_IDS.quiz,
		{
			id: ALL_GAME_IDS.quiz,
			titleKey: 'menu.quiz',
			route: 'quiz',
			category: 'quiz',
			capabilities: {
				online: true,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 12
			},
			tags: ['trivia', 'knowledge', 'multiplayer']
		}
	],
	[
		ALL_GAME_IDS.reserve,
		{
			id: ALL_GAME_IDS.reserve,
			titleKey: 'menu.reserve',
			route: 'reserve',
			category: 'exploration',
			capabilities: {
				online: false,
				seedBased: false,
				threeD: true,
				minPlayers: 1,
				maxPlayers: 1
			},
			tags: ['3d', 'biomes', 'safari', 'threlte']
		}
	],
	[
		ALL_GAME_IDS.mythbusters,
		{
			id: ALL_GAME_IDS.mythbusters,
			titleKey: 'menu.game.mythbusters',
			route: 'game-mythbusters',
			category: 'educational',
			capabilities: {
				online: false,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 1
			},
			tags: ['facts', 'mythbusters', 'trivia']
		}
	],
	[
		ALL_GAME_IDS.population,
		{
			id: ALL_GAME_IDS.population,
			titleKey: 'menu.game.population',
			route: 'game-population',
			category: 'educational',
			capabilities: {
				online: false,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 1
			},
			tags: ['statistics', 'animals', 'comparison']
		}
	],
	[
		ALL_GAME_IDS.habitat,
		{
			id: ALL_GAME_IDS.habitat,
			titleKey: 'menu.game.habitat',
			route: 'game-habitat',
			category: 'educational',
			capabilities: {
				online: false,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 1
			},
			tags: ['biomes', 'geography', 'continents']
		}
	],
	[
		ALL_GAME_IDS.family,
		{
			id: ALL_GAME_IDS.family,
			titleKey: 'menu.game.family',
			route: 'game-family',
			category: 'educational',
			capabilities: {
				online: false,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 1
			},
			tags: ['zoology', 'families', 'species']
		}
	],
	[
		ALL_GAME_IDS.feeding,
		{
			id: ALL_GAME_IDS.feeding,
			titleKey: 'menu.game.feeding',
			route: 'game-feeding',
			category: 'educational',
			capabilities: {
				online: false,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 1
			},
			tags: ['diet', 'nutrition', 'safety']
		}
	],
	[
		ALL_GAME_IDS.memory,
		{
			id: ALL_GAME_IDS.memory,
			titleKey: 'menu.game.memory',
			route: 'game-memory',
			category: 'puzzle',
			capabilities: {
				online: false,
				seedBased: true,
				threeD: false,
				minPlayers: 1,
				maxPlayers: 1
			},
			tags: ['memory', 'tracks', 'traces']
		}
	]
]);

export function getRegisteredGame(id: RegisteredGameId): GameDescriptor | undefined {
	return GAME_REGISTRY.get(id);
}

export function getAllRegisteredGames(): readonly GameDescriptor[] {
	return Array.from(GAME_REGISTRY.values());
}

export function getOnlineCapableGames(): readonly GameDescriptor[] {
	return getAllRegisteredGames().filter((g) => g.capabilities.online);
}

export function getGamesByCategory(category: GameCategory): readonly GameDescriptor[] {
	return getAllRegisteredGames().filter((g) => g.category === category);
}

export function isGameOnlineCapable(id: RegisteredGameId): boolean {
	return GAME_REGISTRY.get(id)?.capabilities.online ?? false;
}
