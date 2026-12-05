import type { TranslationKey } from '#lib/i18n/translations/uk.ts';

/**
 * Теми сайту: перелік і підпис до кожної.
 *
 * Тут, а не в `settings`, з двох причин. Перша — це дані, а `settings` про
 * роботу зі сховищем і застосування вибраного. Друга практична: імпорт
 * `settings` піднімає синглтон, який лізе в DOM, тож звірити перелік у тесті
 * без браузера було б неможливо.
 *
 * ЗНАЧКІВ тут немає навмисно, хоч вони й здаються частиною опису теми: вони
 * тягнуть за собою `lucide-svelte`, а через `settings` — і в кожен тест, що
 * бере налаштування. Перший підхід саме на цьому й завалив набір: тести
 * налаштувань вичерпували п'ять секунд на імпорті бібліотеки значків. Значок
 * живе там, де малюється, і повнота того переліку забезпечена типом.
 *
 * Порядок — той, у якому пункти стоять у меню: першою та, у якій сайт
 * відкривається, решта до неї альтернативи.
 */
export interface ThemeOption {
	id: string;
	labelKey: TranslationKey;
}

export const THEME_OPTIONS = [
	{ id: 'dark', labelKey: 'theme.dark' },
	{ id: 'light-green', labelKey: 'theme.light-green' },
	{ id: 'winter', labelKey: 'theme.winter' },
	{ id: 'orange-purple', labelKey: 'theme.orange-purple' }
] as const satisfies readonly ThemeOption[];

/**
 * Тема — це рівно один із пунктів переліку, і тип виводиться з нього.
 *
 * Так тему НЕ МОЖНА завести повз меню. Доти перелік тем жив у `settings`
 * окремим масивом, а пункти меню — окремим списком у розмітці; тема, дописана
 * лише в один із них, працювала б і зберігалася, але вибрати її не було б чим,
 * і не сказав би про це ніхто.
 */
export type Theme = (typeof THEME_OPTIONS)[number]['id'];

/** Усі теми сайту — рівно ті, що є в переліку. */
export const THEMES: readonly Theme[] = THEME_OPTIONS.map((option) => option.id);

/** Мапа теми на CSS-схему використовується і контролером, і першим кадром. */
export const SCHEME = {
	dark: 'dark',
	'light-green': 'only light',
	winter: 'only light',
	'orange-purple': 'dark'
} as const satisfies Record<Theme, 'dark' | 'only light'>;

export const DARK_SCHEME_THEMES: readonly Theme[] = THEMES.filter(
	(theme) => SCHEME[theme] === 'dark'
);

const SYSTEM_THEMES = { dark: 'dark', other: 'light-green' } as const satisfies Record<
	'dark' | 'other',
	Theme
>;
const THEME_ALIASES = { light: 'light-green' } as const satisfies Record<string, Theme>;

export function systemTheme(isDark: boolean): Theme {
	return isDark ? SYSTEM_THEMES.dark : SYSTEM_THEMES.other;
}

export function themeFirstFrame(storagePrefix: string): string {
	return JSON.stringify({
		key: `${storagePrefix}theme`,
		scheme: SCHEME,
		system: SYSTEM_THEMES,
		aliases: THEME_ALIASES
	});
}
