export type Language =
	| 'uk'
	| 'en'
	| 'en-us'
	| 'de'
	| 'nl'
	| 'be'
	| 'pl'
	| 'cs'
	| 'sk'
	| 'bg'
	| 'hr'
	| 'sl'
	| 'mk'
	| 'es'
	| 'ca'
	| 'fr'
	| 'pt'
	| 'it'
	| 'ro'
	| 'sv'
	| 'no'
	| 'da'
	| 'is'
	| 'ga'
	| 'cy'
	| 'et'
	| 'lv'
	| 'lt'
	| 'fi'
	| 'el'
	| 'sq'
	| 'crh'
	| 'tr'
	| 'ka'
	| 'ja'
	| 'ko'
	| 'he'
	| 'mt'
	| 'chk'
	| 'pon'
	| 'kos'
	| 'yap';

/**
 * Мови, які сайт СПРАВДІ віддає. Порядок тут — порядок у перемикачі.
 *
 * Це не те саме, що `Language`. Тип перелічує коди, про які проєкт знає — для
 * них уже є підпис і прапор; цей масив перелічує ті, у яких є ПОВНИЙ словник.
 * Різниця не формальна: неповна мова показала б ключі замість тексту, а
 * перевірка типів цього не ловить — `td()` бере рядок і повертає рядок.
 *
 * Увімкнути мову — це дописати її сюди й покласти словник. Обидва кроки
 * стереже `src/i18n-completeness.test.ts`: він падає, якщо зроблено лише один.
 */
export const LANGUAGES: readonly Language[] = [
	'uk',
	'en',
	'en-us',
	'de',
	'nl',
	'be',
	'pl',
	'cs',
	'sk',
	'bg',
	'hr',
	'sl',
	'mk',
	'es',
	'ca',
	'fr',
	'pt',
	'it',
	'ro',
	'sv',
	'no',
	'da',
	'is',
	'ga',
	'cy',
	'et',
	'lv',
	'lt',
	'fi',
	'el',
	'sq',
	'crh',
	'tr',
	'ka',
	'ja',
	'ko',
	'he',
	'mt',
	'chk',
	'pon',
	'kos',
	'yap'
];

/** Мова, що живе на ГОЛОМУ шляху: `/`, а не `/uk/`. */
export const DEFAULT_LANGUAGE: Language = 'uk';

/**
 * Мови в сегменті адреси. `uk` сюди не входить свідомо: інакше той самий
 * вміст існував би за двома адресами (`/` і `/uk/`) і конкурував сам із собою
 * в індексі. Ціна рішення — `/uk/` віддає 404-фолбек; записано в
 * PROJECT-CONTEXT.md.
 */
export const PREFIXED_LANGUAGES: readonly Language[] = LANGUAGES.filter(
	(lang) => lang !== DEFAULT_LANGUAGE
);
