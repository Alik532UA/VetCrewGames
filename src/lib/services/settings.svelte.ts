import { browser } from '$app/env';
import { on } from 'svelte/events';
import { storage } from '#lib/services/storage.ts';
import type { TranslationKey } from '#lib/i18n/translations/uk.ts';
import { LANGUAGES, type Language, textDirection } from '#lib/i18n/routing.ts';

import { THEMES, type Theme } from '#lib/config/themes.ts';

// Тип і перелік тем живуть у конфігу: там же, де пункти меню, — див. themes.ts.
export type { Theme };
/**
 * Мова інтерфейсу — це та сама мова, що й в адресі, тож тип береться з
 * `routing.ts`, а не оголошується вдруге. Доти тут стояв власний union із двох
 * значень: додавання третьої мови його б не зачепило, і застосунок мовчки
 * вважав би її невідомою — рівно той клас розбіжності, від якого routing і
 * заведений одним джерелом правди.
 */
export type Locale = Language;
export type Font = 'shantell-sans' | 'e-ukraine';
/** Яку смугу прокрутки малювати: системну чи власну (SCROLLBAR-v8 § 2.2). */
export type ScrollbarMode = 'standard' | 'custom';

const LOCALES: readonly Locale[] = LANGUAGES;
const FONTS: readonly Font[] = ['shantell-sans', 'e-ukraine'];
const SCROLLBAR_MODES: readonly ScrollbarMode[] = ['standard', 'custom'];

const DARK_SCHEME_THEMES: readonly Theme[] = ['dark', 'orange-purple'];

const isTheme = (value: string | null): value is Theme => THEMES.includes(value as Theme);
const isLocale = (value: string | null): value is Locale => LOCALES.includes(value as Locale);
const isFont = (value: string | null): value is Font =>
	FONTS.includes(value as Font) || value === 'inglobal';
const isScrollbarMode = (value: string | null): value is ScrollbarMode =>
	SCROLLBAR_MODES.includes(value as ScrollbarMode);

/**
 * Налаштування застосунку: тема, мова, шрифт, наскрізний рахунок.
 *
 * **Чому тут немає жодного `$effect`.** Це module-level singleton
 * (`export const settings = new Settings()`), і для такої форми контролера
 * `$effect` у конструкторі кидає `effect_orphan` — саме тому раніше тут стояв
 * `$effect.root`. Він давав чотири ефекти, які ніхто ніколи не прибирає, і
 * заразом два дефекти, яких із самого коду не видно (SVELTE-CORE-v8 § 1.9):
 *
 *  * ефект спрацьовує на БУДЬ-ЯКУ зміну стану — зокрема на ту, що прийшла із
 *    самого сховища під час гідрації. Тобто застосунок перезаписував у
 *    `localStorage` рівно те, що звідти щойно прочитав;
 *  * логіка «застосувати тему до DOM» існувала в трьох копіях: двічі в
 *    конструкторі й раз в ефекті. Розходяться такі копії мовчки.
 *
 * Канон для module-level singleton — **наскрізний запис у мутаторі**: стан,
 * DOM і сховище оновлюються там, де відбувається сама подія. Гідрація —
 * у конструкторі, підписка на зовнішнє джерело — в `init()`, чий cleanup
 * повертає компонент-споживач (§ 2.6).
 */
class Settings {
	theme = $state<Theme>('dark');
	locale = $state<Locale>('uk');
	font = $state<Font>('shantell-sans');
	/*
	 * SYNC: значення за замовчуванням і ключ сховища продубльовані в інлайн-скрипті
	 * `src/app.html`. Розходження видно як зміну вигляду смуги під час гідрації —
	 * тобто рівно те мигання, заради якого той скрипт і існує (SCROLLBAR-v8 § 2.2).
	 */
	scrollbarMode = $state<ScrollbarMode>('custom');
	/**
	 * Чи діють одиночні літерні скорочення (`T`, `L`, `F`) і службові жести (`V`, `R`).
	 *
	 * **Це вимога WCAG SC 2.1.4 «Character Key Shortcuts», рівень A** — тобто
	 * мінімальний, а не побажання. Критерій каже: скорочення з однієї літери мусить
	 * або вимикатися, або перепризначатися, або діяти лише у фокусі відповідного
	 * компонента (HOTKEYS-v8 § 3). Тут обрано перший шлях — вимикач.
	 *
	 * Кому це потрібно: тим, хто вводить текст голосом, і тим, хто користується
	 * клавіатурою з надмірними натисканнями. Диктування розсипається на одиночні
	 * літери, і кожна з них виконує команду — саме тому критерій рівня A.
	 *
	 * **Чому вимикач, а не перепризначення.** Скорочень тут п'ять, а не набір на
	 * кожну дію гри; діалог розвʼязання конфліктів клавіш коштував би більше за
	 * все, що він захищає. Перепризначення лишається дешевим кроком уперед, якщо
	 * скорочень колись стане більше.
	 *
	 * **Чому службові жести теж під ним.** `V` і `R` — теж одиночні літери, і `R`
	 * стирає весь місцевий прогрес. Вимикач, який лишає живим саме найдорожче
	 * скорочення, був би вимикачем лише на вигляд. Вхід у службове табло при цьому
	 * не зникає: `?debug=1` діє завжди й не залежить від клавіатури
	 * (DEBUGGING-v8 § 3.1).
	 */
	shortcutsEnabled = $state<boolean>(true);
	score = $state<number>(0);
	headerTitleKey = $state<TranslationKey | null>(null);
	/**
	 * Що робить кнопка «назад» у шапці, коли на сторінці є свій крок назад.
	 *
	 * `null` — звичайна поведінка, тобто перехід на головну. Ставить це сама
	 * сторінка й сама ж прибирає у своєму cleanup: у «Де живем?» спершу треба
	 * повернутися до вибору режиму, а вже звідти — з гри.
	 */
	headerBack = $state<(() => void) | null>(null);

	/** Хто саме зараз володіє шапкою. Порівнюється тотожністю, а не значенням. */
	#headerOwner: symbol | null = null;

	/** `true`, доки користувач не обрав тему сам: тоді її диктує система. */
	#themeFollowsSystem = true;

	constructor() {
		if (!browser) return;

		// SYNC: та сама міграція 'light' → 'light-green' і той самий вибір за
		// `prefers-color-scheme` продубльовані в інлайн-скрипті `src/app.html`.
		// Інакше ніяк: скрипт першого кадру не може імпортувати цей модуль. Обидва
		// місця правляться разом (UI-UX-v8 § 1.1).
		const savedTheme = storage.get('theme');
		if (savedTheme === 'light' || isTheme(savedTheme)) {
			this.theme = savedTheme === 'light' ? 'light-green' : savedTheme;
			this.#themeFollowsSystem = false;
		} else {
			this.theme = this.#systemTheme();
		}
		this.#applyTheme();

		// Мову тут НЕ читаємо зі сховища: її диктує адреса, і виставляє її
		// кореневий layout через `applyRouteLocale()` ще до рендеру дітей.
		// Збережений вибір застосовується лише на голому шляху — і не тут, а
		// навігацією, бо змінити треба адресу, а не тільки текст (I18N-v8 § 3.3).
		this.#applyLocale();

		const savedScrollbar = storage.get('scrollbarMode');
		if (isScrollbarMode(savedScrollbar)) this.scrollbarMode = savedScrollbar;

		const savedFont = storage.get('font');
		if (savedFont === 'inglobal') {
			this.font = 'shantell-sans';
			storage.set('font', 'shantell-sans');
		} else if (isFont(savedFont)) {
			this.font = savedFont;
		}
		this.#applyFont();

		// Типове значення — `true`: скорочення діють, доки їх не вимкнули. Ключа
		// немає, доки людина не торкалася вимикача, тож перевіряється саме рядок
		// `'0'`, а не істинність — будь-яке інше значення означає «не вимикали».
		if (storage.get('shortcuts') === '0') this.shortcutsEnabled = false;

		// `Number.isFinite`, а не гола перевірка на істинність: зіпсоване значення
		// давало б `NaN`, і рахунок ставав `NaN` до кінця сесії, ніде не впавши.
		const savedScore = Number.parseInt(storage.get('score') ?? '', 10);
		if (Number.isFinite(savedScore)) this.score = savedScore;
	}

	/**
	 * Підписка на системну тему. Викликає `+layout.svelte` один раз і повертає
	 * cleanup із свого `onMount` — `$effect` тут недоступний за визначенням
	 * (див. докблок класу).
	 */
	init(): () => void {
		if (!browser) return () => {};

		// `on` зі `svelte/events` замість `addEventListener`: він повертає функцію
		// зняття, тож у cleanup нічого не треба повторювати руками. Доти підписка
		// не знімалася взагалі.
		return on(window.matchMedia('(prefers-color-scheme: dark)'), 'change', () => {
			if (!this.#themeFollowsSystem) return;
			this.theme = this.#systemTheme();
			this.#applyTheme();
		});
	}

	#systemTheme(): Theme {
		return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light-green';
	}

	/**
	 * Мета-тег рухомий навмисно: статичне значення повертає Force Dark Mode на
	 * Android Chrome, який самовільно інвертує кольори світлих тем
	 * (UI-UX-v8 § 1.2).
	 */
	#applyTheme(): void {
		document.documentElement.setAttribute('data-theme', this.theme);
		const meta = document.querySelector('meta[name="color-scheme"]');
		// Те саме, що в скрипті першого кадру: `only light` — відмова від Auto
		// Dark Theme на Android (UI-UX-v9 `UIUX-ONLY-LIGHT`).
		meta?.setAttribute('content', DARK_SCHEME_THEMES.includes(this.theme) ? 'dark' : 'only light');
	}

	#applyLocale(): void {
		document.documentElement.setAttribute('lang', this.locale);
		document.documentElement.setAttribute('dir', textDirection(this.locale));
	}

	#applyFont(): void {
		document.documentElement.setAttribute('data-font', this.font);
	}

	/**
	 * Додати очки.
	 *
	 * Кличуть НЕ контролери ігор, а `services/playerData`: він додає до цього рівно
	 * одне — повідомлення для синхронізації з акаунтом. Сам рахунок лишився тут, бо
	 * його показує шапка на кожній сторінці: у чанку кореневого layout цей модуль
	 * і так є, а `playerData` туди краще не тягнути (бюджет — гейт `check:build`).
	 */
	addScore(points: number): void {
		this.score += points;
		storage.set('score', this.score.toString());
	}

	/**
	 * Поставити рахунок числом — потрібне синхронізації з акаунтом і виходу з нього.
	 *
	 * `addScore` для цього не годиться: злите з хмарою значення — це НЕ приріст, і
	 * рахувати з нього різницю означало б два джерела правди про те саме число.
	 * Наскрізний запис у мутаторі, як і в решті сеттерів (SVELTE-CORE-v8 § 1.9).
	 */
	setScore(value: number): void {
		this.score = value;
		storage.set('score', this.score.toString());
	}

	setTheme(theme: Theme): void {
		this.previewedTheme = null;
		this.theme = theme;
		this.#themeFollowsSystem = false;
		this.#applyTheme();
		storage.set('theme', theme);
	}

	/**
	 * Тема, яку показуємо «на пробу» під курсором, або `null`
	 * (THEME-SWITCHER § 2.1).
	 *
	 * ОКРЕМО від `theme`: та означає «що обрано», лежить у сховищі й нею
	 * світиться активний пункт меню. Прев'ю в те саме поле змусило б позначку
	 * їхати за курсором, а після відведення сторінка лишалася б у тій темі, на
	 * якій мишу востаннє тримали — тобто випадковий рух через меню мовчки міняв
	 * би настройку. Тут іще один наслідок: `setTheme` знімає `#themeFollowsSystem`,
	 * тож прев'ю через нього відрізало б стеження за системною темою.
	 */
	previewedTheme = $state<Theme | null>(null);

	/**
	 * Показує тему «на пробу», поки курсор на її пункті; `null` — вертає обрану.
	 *
	 * Нічого не зберігає, не чіпає `theme` і не рушає `#themeFollowsSystem`:
	 * малює документ напряму.
	 */
	previewTheme(theme: Theme | null): void {
		if (!browser) return;
		this.previewedTheme = theme;
		document.documentElement.setAttribute('data-theme', theme ?? this.theme);
	}

	/**
	 * Мова, яку диктує АДРЕСА. У сховище не пишеться: сегмент шляху — це запит
	 * на конкретну сторінку, а не вибір користувача (I18N-v8 § 3.3, порядок
	 * «адреса → збережений вибір → типова»).
	 *
	 * Викликається з кореневого layout ДО рендеру дітей: під час prerender
	 * сторінки генеруються послідовно в одному процесі, і модульний синглтон
	 * переносить значення з попередньої сторінки на наступну. Ознака помилки —
	 * `/en/` українською (SVELTE-CORE-v8 § 5.1).
	 */
	applyRouteLocale(locale: Locale): void {
		if (this.locale !== locale) this.locale = locale;
		if (browser) this.#applyLocale();
	}

	/**
	 * Вибір користувача. Мову міняє навігація на мовну адресу, а це — тільки
	 * запам'ятовування, щоб наступний захід на голий шлях відкрився нею ж.
	 */
	rememberLocale(locale: Locale): void {
		storage.set('locale', locale);
	}

	/** Збережений вибір або `null`, якщо його не робили. */
	savedLocale(): Locale | null {
		const saved = storage.get('locale');
		return isLocale(saved) ? saved : null;
	}

	setScrollbarMode(mode: ScrollbarMode): void {
		this.scrollbarMode = mode;
		storage.set('scrollbarMode', mode);
	}

	setFont(font: Font): void {
		this.font = font;
		this.#applyFont();
		storage.set('font', font);
	}

	/**
	 * Увімкнути або вимкнути одиночні літерні скорочення (WCAG SC 2.1.4).
	 *
	 * Наскрізний запис у мутаторі, як і в решти налаштувань: `$effect` тут кинув
	 * би `effect_orphan` (див. докблок класу).
	 */
	setShortcutsEnabled(enabled: boolean): void {
		this.shortcutsEnabled = enabled;
		storage.set('shortcuts', enabled ? '1' : '0');
	}

	/**
	 * Забрати шапку собі: заголовок і, за потреби, власний крок «назад».
	 *
	 * Повертає функцію звільнення — і вона знає СВОГО власника поіменно. Це не
	 * педантизм, а єдиний спосіб бути правильним: під час переходу нова
	 * сторінка монтується раніше, ніж стара знищується, тож стара чистить уже
	 * чужу шапку.
	 *
	 * Порівняння за ключем тут не рятує. «Де живем?» має три сторінки — вибір
	 * режиму й дві гри — і ВСІ ТРИ ставлять `habitat.title`. Стара, знищуючись,
	 * бачила свій ключ на місці (його щойно поставила нова) і чесно його
	 * стирала: заголовок ставав `null`, шапка вважала сторінку головною й
	 * ховала «назад». Прямий захід працював, перехід із меню — ні, і саме так
	 * це й виглядало для гравця.
	 */
	claimHeader(key: TranslationKey, back: (() => void) | null = null): () => void {
		const owner = Symbol(key);
		this.#headerOwner = owner;
		this.headerTitleKey = key;
		this.headerBack = back;

		return () => {
			// Шапку вже забрав хтось інший — тоді нам тут нічого чистити.
			if (this.#headerOwner !== owner) return;
			this.#headerOwner = null;
			this.headerTitleKey = null;
			this.headerBack = null;
		};
	}
}

export const settings = new Settings();
